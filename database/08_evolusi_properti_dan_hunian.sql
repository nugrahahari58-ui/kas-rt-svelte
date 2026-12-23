-- =============================================================================
-- kas-rt-svelte — Evolusi Skema Properti, Hunian & Audit Iuran per Properti
-- File: database/08_evolusi_properti_dan_hunian.sql
-- Target: PostgreSQL 14+ (DB-First, 100% Idempotent, Single Transaction)
--
-- PRASYARAT WAJIB:
--   1. database/01_schema.sql sudah dijalankan.
--   2. database/02_views_and_indexes.sql sudah dijalankan.
--   3. database/04_tarif_iuran.sql sudah dijalankan (fn_get_nominal_iuran &
--      fn_ceklist_bayar_iuran).
--
-- CATATAN PRIVASI:
--   Skrip ini TIDAK mengandung data pribadi (PII) dan aman di-track di Git.
--
-- DESKRIPSI:
--   1. Memastikan kolom warga.kategori_iuran & warga.keterangan_iuran tersedia
--      secara idempotent (kompatibel baik sebelum maupun sesudah 07_*.sql).
--   2. Menambahkan kolom nullable buku_kas.properti_id (FK -> properti.id
--      ON DELETE SET NULL) agar riwayat pembayaran iuran menempel pada rumah
--      fisik saat penyewa kontrakan berganti di tengah tahun.
--   3. Menambahkan indeks komposit & parsial pendukung:
--      - idx_buku_kas_org_properti_iuran
--      - idx_buku_kas_properti_id
--      - idx_penghuni_properti_properti_aktif (upgrade dengan tanggal_mulai DESC)
--   4. Backfill buku_kas.properti_id untuk transaksi eksisting yang sudah
--      memiliki warga_id.
--   5. Memperbarui fn_ceklist_bayar_iuran() dengan signature & perilaku identik
--      plus otomatis mengisi buku_kas.properti_id.
--   6. Memperbarui view v_ceklist_iuran_tahunan (mempertahankan 26 kolom
--      eksisting persis) agar mencocokkan pembayaran berdasarkan properti_id
--      (dengan fallback ke warga_id jika properti_id NULL).
--   7. Menambahkan view v_ringkasan_properti_hunian untuk daftar master seluruh
--      properti aktif (termasuk KOSONG & FASUM) beserta penghuni aktif dan
--      jumlah riwayat penghuni.
-- =============================================================================

BEGIN;

-- =============================================================================
-- 0. PASTIKAN KOLOM kategori_iuran & keterangan_iuran TERSEDIA (DEFENSIVE)
-- =============================================================================

ALTER TABLE warga
    ADD COLUMN IF NOT EXISTS kategori_iuran VARCHAR(20) NOT NULL DEFAULT 'AKTIF';

ALTER TABLE warga
    ADD COLUMN IF NOT EXISTS keterangan_iuran VARCHAR(120);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'ck_warga_kategori_iuran'
          AND conrelid = 'warga'::regclass
    ) THEN
        ALTER TABLE warga
            ADD CONSTRAINT ck_warga_kategori_iuran
            CHECK (kategori_iuran IN ('AKTIF', 'PENGURUS', 'TIDAK_MAMPU', 'KOSONG'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_warga_org_kategori_iuran
    ON warga (organisasi_id, kategori_iuran);

-- =============================================================================
-- 1. KOLOM properti_id PADA TABEL buku_kas (NULLABLE, IDEMPOTENT)
-- =============================================================================

ALTER TABLE buku_kas
    ADD COLUMN IF NOT EXISTS properti_id UUID REFERENCES properti(id) ON DELETE SET NULL;

COMMENT ON COLUMN buku_kas.properti_id
    IS 'Referensi opsional ke properti fisik tempat pembayaran iuran berlaku; menjaga histori lunas rumah tetap utuh meski penyewa kontrakan berganti.';

-- =============================================================================
-- 2. INDEKS KOMPOSIT & PARSIAL PENDUKUNG
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_buku_kas_org_properti_iuran
    ON buku_kas (organisasi_id, properti_id, tahun_periode, bulan_periode)
    WHERE jenis_transaksi = 'PEMASUKAN' AND kategori = 'Iuran Bulanan';

CREATE INDEX IF NOT EXISTS idx_buku_kas_properti_id
    ON buku_kas (properti_id)
    WHERE properti_id IS NOT NULL;

-- Upgrade indeks eksisting dari 02_views_and_indexes.sql agar menyertakan tanggal_mulai DESC
DROP INDEX IF EXISTS idx_penghuni_properti_properti_aktif;
CREATE INDEX IF NOT EXISTS idx_penghuni_properti_properti_aktif
    ON penghuni_properti (properti_id, aktif, tanggal_mulai DESC);

-- =============================================================================
-- 3. BACKFILL buku_kas.properti_id UNTUK TRANSAKSI EKSISTING
-- =============================================================================

UPDATE buku_kas bk
SET properti_id = resolved.properti_id
FROM (
    SELECT
        bk_inner.id AS buku_kas_id,
        COALESCE(
            (
                SELECT pp.properti_id
                FROM warga w
                INNER JOIN penghuni_properti pp
                    ON pp.kartu_keluarga_id = w.kartu_keluarga_id
                WHERE w.id = bk_inner.warga_id
                ORDER BY pp.aktif DESC, pp.tanggal_mulai DESC, pp.dibuat_pada DESC
                LIMIT 1
            ),
            (
                SELECT t.properti_id
                FROM tagihan t
                WHERE t.id = bk_inner.tagihan_id
                  AND t.properti_id IS NOT NULL
            )
        ) AS properti_id
    FROM buku_kas bk_inner
    WHERE bk_inner.properti_id IS NULL
      AND bk_inner.warga_id IS NOT NULL
) resolved
WHERE bk.id = resolved.buku_kas_id
  AND resolved.properti_id IS NOT NULL;

-- =============================================================================
-- 4. PEMBARUAN FUNGSI fn_ceklist_bayar_iuran() (OTOMATIS ISI properti_id)
-- =============================================================================

CREATE OR REPLACE FUNCTION fn_ceklist_bayar_iuran(
    p_organisasi_id  UUID,
    p_warga_id       UUID,
    p_jenis_iuran_id UUID,
    p_akun_kas_id    UUID,
    p_bulan_periode  SMALLINT,
    p_tahun_periode  SMALLINT,
    p_tanggal_bayar  DATE    DEFAULT CURRENT_DATE,
    p_dicatat_oleh   UUID    DEFAULT NULL,
    p_nama_petugas   VARCHAR DEFAULT 'admin'
)
RETURNS TABLE (
    tagihan_id     UUID,
    buku_kas_id    UUID,
    tarif_iuran_id UUID,
    nominal        NUMERIC(15,2),
    kode_transaksi VARCHAR
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_kartu_keluarga_id UUID;
    v_nama_warga        VARCHAR(150);
    v_properti_id       UUID;
    v_nama_iuran        VARCHAR(100);
    v_tanggal_periode   DATE;
    v_tanggal_bayar     DATE := COALESCE(p_tanggal_bayar, CURRENT_DATE);
    v_tarif_id          UUID;
    v_nominal           NUMERIC(15,2);
    v_tagihan_id        UUID;
    v_tagihan_status    VARCHAR(20);
    v_buku_kas_id       UUID;
    v_kode_transaksi    VARCHAR(40);
    v_keterangan        TEXT;
BEGIN
    -- 1. Validasi parameter periode
    IF p_bulan_periode IS NULL OR p_bulan_periode < 1 OR p_bulan_periode > 12 THEN
        RAISE EXCEPTION 'Bulan periode tidak valid (%). Harus antara 1 sampai 12.', p_bulan_periode;
    END IF;

    IF p_tahun_periode IS NULL OR p_tahun_periode < 2000 OR p_tahun_periode > 2100 THEN
        RAISE EXCEPTION 'Tahun periode tidak valid (%). Harus antara 2000 sampai 2100.', p_tahun_periode;
    END IF;

    -- 2. Validasi warga & resolusi kartu_keluarga_id
    SELECT
        w.kartu_keluarga_id,
        w.nama_lengkap
    INTO
        v_kartu_keluarga_id,
        v_nama_warga
    FROM warga w
    WHERE w.id = p_warga_id
      AND w.organisasi_id = p_organisasi_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Warga dengan id % tidak ditemukan pada organisasi %.',
            p_warga_id, p_organisasi_id;
    END IF;

    -- 3. Validasi jenis_iuran pada organisasi
    SELECT ji.nama_iuran
    INTO v_nama_iuran
    FROM jenis_iuran ji
    WHERE ji.id = p_jenis_iuran_id
      AND ji.organisasi_id = p_organisasi_id
      AND ji.aktif = TRUE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Jenis iuran aktif dengan id % tidak ditemukan pada organisasi %.',
            p_jenis_iuran_id, p_organisasi_id;
    END IF;

    -- 4. Validasi akun_kas pada organisasi
    PERFORM 1
    FROM akun_kas ak
    WHERE ak.id = p_akun_kas_id
      AND ak.organisasi_id = p_organisasi_id
      AND ak.aktif = TRUE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Akun kas aktif dengan id % tidak ditemukan pada organisasi %.',
            p_akun_kas_id, p_organisasi_id;
    END IF;

    -- 5. Resolusi properti aktif (fallback ke riwayat terbaru jika belum aktif)
    SELECT pp.properti_id
    INTO v_properti_id
    FROM penghuni_properti pp
    WHERE pp.kartu_keluarga_id = v_kartu_keluarga_id
    ORDER BY pp.aktif DESC, pp.tanggal_mulai DESC, pp.dibuat_pada DESC
    LIMIT 1;

    -- 6. Lookup tarif & nominal sesuai periode tagihan
    v_tanggal_periode := make_date(p_tahun_periode::INTEGER, p_bulan_periode::INTEGER, 1);

    SELECT
        g.tarif_iuran_id,
        g.nominal
    INTO
        v_tarif_id,
        v_nominal
    FROM fn_get_nominal_iuran(p_jenis_iuran_id, v_tanggal_periode) g;

    IF v_nominal IS NULL OR v_nominal <= 0 THEN
        RAISE EXCEPTION 'Nominal tarif untuk jenis_iuran % pada periode %/% tidak valid (%).',
            p_jenis_iuran_id, LPAD(p_bulan_periode::TEXT, 2, '0'), p_tahun_periode, v_nominal;
    END IF;

    -- 7. Cek tagihan aktif untuk (organisasi, jenis_iuran, kartu_keluarga, bulan, tahun)
    SELECT
        t.id,
        t.status
    INTO
        v_tagihan_id,
        v_tagihan_status
    FROM tagihan t
    WHERE t.organisasi_id = p_organisasi_id
      AND t.jenis_iuran_id = p_jenis_iuran_id
      AND t.kartu_keluarga_id = v_kartu_keluarga_id
      AND t.bulan_periode = p_bulan_periode
      AND t.tahun_periode = p_tahun_periode
      AND t.status <> 'DIBATALKAN'
    FOR UPDATE;

    IF FOUND THEN
        IF v_tagihan_status = 'LUNAS' THEN
            RAISE EXCEPTION 'Iuran % periode %/% untuk warga % sudah LUNAS.',
                v_nama_iuran,
                LPAD(p_bulan_periode::TEXT, 2, '0'),
                p_tahun_periode,
                v_nama_warga;
        END IF;

        UPDATE tagihan t
        SET
            status         = 'LUNAS',
            nominal        = v_nominal,
            tarif_iuran_id = v_tarif_id,
            properti_id    = COALESCE(t.properti_id, v_properti_id)
        WHERE t.id = v_tagihan_id;
    ELSE
        INSERT INTO tagihan (
            organisasi_id,
            jenis_iuran_id,
            tarif_iuran_id,
            properti_id,
            kartu_keluarga_id,
            bulan_periode,
            tahun_periode,
            nominal,
            jatuh_tempo,
            status
        )
        VALUES (
            p_organisasi_id,
            p_jenis_iuran_id,
            v_tarif_id,
            v_properti_id,
            v_kartu_keluarga_id,
            p_bulan_periode,
            p_tahun_periode,
            v_nominal,
            (v_tanggal_periode + INTERVAL '1 month - 1 day')::DATE,
            'LUNAS'
        )
        RETURNING id INTO v_tagihan_id;
    END IF;

    -- 8. Generate kode_transaksi unik & insert PEMASUKAN ke buku_kas (dengan properti_id)
    v_kode_transaksi := 'TX-I-' || TO_CHAR(v_tanggal_bayar, 'YYYYMMDD') || '-' ||
                        UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));

    v_keterangan := 'Pembayaran ' || v_nama_iuran || ' periode ' ||
                    LPAD(p_bulan_periode::TEXT, 2, '0') || '/' || p_tahun_periode::TEXT ||
                    ' - ' || v_nama_warga ||
                    CASE
                        WHEN COALESCE(TRIM(p_nama_petugas), '') <> ''
                            THEN ' (Petugas: ' || TRIM(p_nama_petugas) || ')'
                        ELSE ''
                    END;

    INSERT INTO buku_kas (
        organisasi_id,
        akun_kas_id,
        tagihan_id,
        warga_id,
        properti_id,
        kode_transaksi,
        jenis_transaksi,
        kategori,
        nama_pembayar,
        bulan_periode,
        tahun_periode,
        nominal,
        tanggal_transaksi,
        keterangan,
        dicatat_oleh
    )
    VALUES (
        p_organisasi_id,
        p_akun_kas_id,
        v_tagihan_id,
        p_warga_id,
        v_properti_id,
        v_kode_transaksi,
        'PEMASUKAN',
        v_nama_iuran,
        v_nama_warga,
        p_bulan_periode,
        p_tahun_periode,
        v_nominal,
        v_tanggal_bayar,
        v_keterangan,
        p_dicatat_oleh
    )
    RETURNING id INTO v_buku_kas_id;

    -- 9. Kembalikan ringkasan hasil pencatatan atomik
    RETURN QUERY
    SELECT
        v_tagihan_id,
        v_buku_kas_id,
        v_tarif_id,
        v_nominal,
        v_kode_transaksi;
END;
$$;

COMMENT ON FUNCTION fn_ceklist_bayar_iuran(UUID, UUID, UUID, UUID, SMALLINT, SMALLINT, DATE, UUID, VARCHAR)
    IS 'Mencatat pembayaran ceklist iuran secara atomik: lookup tarif periode via fn_get_nominal_iuran(), upsert tagihan LUNAS (tolak jika sudah LUNAS), dan insert PEMASUKAN ke buku_kas beserta properti_id.';

-- =============================================================================
-- 5. PEMBARUAN VIEW v_ceklist_iuran_tahunan (26 KOLOM EKSISTING PRESERVED)
-- =============================================================================

CREATE OR REPLACE VIEW v_ceklist_iuran_tahunan AS
WITH hunian_aktif AS (
    SELECT DISTINCT ON (pp.kartu_keluarga_id)
        pp.kartu_keluarga_id,
        p.id AS properti_id,
        p.blok,
        p.nomor_rumah
    FROM penghuni_properti pp
    INNER JOIN properti p
        ON p.id = pp.properti_id
    WHERE pp.aktif = TRUE
    ORDER BY pp.kartu_keluarga_id, pp.tanggal_mulai DESC, pp.dibuat_pada DESC
),
tahun_tersedia AS (
    SELECT DISTINCT
        bk.organisasi_id,
        bk.tahun_periode
    FROM buku_kas bk
    WHERE bk.jenis_transaksi = 'PEMASUKAN'
      AND bk.kategori = 'Iuran Bulanan'
      AND bk.tahun_periode IS NOT NULL
    UNION
    SELECT
        o.id AS organisasi_id,
        EXTRACT(YEAR FROM CURRENT_DATE)::SMALLINT AS tahun_periode
    FROM organisasi o
    WHERE o.aktif = TRUE
)
SELECT
    w.organisasi_id,
    tt.tahun_periode,
    w.id AS warga_id,
    w.kode_warga,
    w.nama_lengkap,
    w.hubungan_keluarga,
    w.status_warga,
    kk.id AS kartu_keluarga_id,
    kk.nomor_kk,
    ha.properti_id,
    ha.blok,
    ha.nomor_rumah,
    COALESCE(BOOL_OR(bk.bulan_periode = 1),  FALSE) AS jan,
    COALESCE(BOOL_OR(bk.bulan_periode = 2),  FALSE) AS feb,
    COALESCE(BOOL_OR(bk.bulan_periode = 3),  FALSE) AS mar,
    COALESCE(BOOL_OR(bk.bulan_periode = 4),  FALSE) AS apr,
    COALESCE(BOOL_OR(bk.bulan_periode = 5),  FALSE) AS mei,
    COALESCE(BOOL_OR(bk.bulan_periode = 6),  FALSE) AS jun,
    COALESCE(BOOL_OR(bk.bulan_periode = 7),  FALSE) AS jul,
    COALESCE(BOOL_OR(bk.bulan_periode = 8),  FALSE) AS agt,
    COALESCE(BOOL_OR(bk.bulan_periode = 9),  FALSE) AS sep,
    COALESCE(BOOL_OR(bk.bulan_periode = 10), FALSE) AS okt,
    COALESCE(BOOL_OR(bk.bulan_periode = 11), FALSE) AS nov,
    COALESCE(BOOL_OR(bk.bulan_periode = 12), FALSE) AS des,
    COUNT(DISTINCT bk.bulan_periode)::INTEGER AS total_bulan_lunas,
    COALESCE(SUM(bk.nominal), 0)::NUMERIC(15,2) AS total_nominal_tahun
FROM warga w
INNER JOIN kartu_keluarga kk
    ON kk.id = w.kartu_keluarga_id
INNER JOIN tahun_tersedia tt
    ON tt.organisasi_id = w.organisasi_id
LEFT JOIN hunian_aktif ha
    ON ha.kartu_keluarga_id = kk.id
LEFT JOIN buku_kas bk
    ON bk.organisasi_id = w.organisasi_id
   AND bk.jenis_transaksi = 'PEMASUKAN'
   AND bk.kategori = 'Iuran Bulanan'
   AND bk.tahun_periode = tt.tahun_periode
   AND (
       (bk.properti_id IS NOT NULL AND bk.properti_id = ha.properti_id)
       OR (bk.properti_id IS NULL AND bk.warga_id = w.id)
   )
WHERE w.status_warga = 'AKTIF'
  AND w.kategori_iuran = 'AKTIF'
GROUP BY
    w.organisasi_id,
    tt.tahun_periode,
    w.id,
    w.kode_warga,
    w.nama_lengkap,
    w.hubungan_keluarga,
    w.status_warga,
    kk.id,
    kk.nomor_kk,
    ha.properti_id,
    ha.blok,
    ha.nomor_rumah;

COMMENT ON VIEW v_ceklist_iuran_tahunan
    IS 'Matriks status pembayaran Iuran Bulanan (jan-des) per warga aktif wajib iuran (kategori_iuran = AKTIF) dan tahun periode, mencocokkan pembayaran berdasarkan properti_id agar histori lunas rumah tetap utuh saat pergantian penyewa.';

-- =============================================================================
-- 6. VIEW BARU v_ringkasan_properti_hunian (MASTER PROPERTI + HUNIAN AKTIF)
-- =============================================================================

CREATE OR REPLACE VIEW v_ringkasan_properti_hunian AS
WITH penghuni_aktif AS (
    SELECT DISTINCT ON (pp.properti_id)
        pp.id AS penghuni_properti_id,
        pp.properti_id,
        pp.kartu_keluarga_id,
        pp.jenis_hubungan,
        pp.tanggal_mulai AS tanggal_mulai_huni
    FROM penghuni_properti pp
    WHERE pp.aktif = TRUE
    ORDER BY pp.properti_id, pp.tanggal_mulai DESC, pp.dibuat_pada DESC
),
kepala_keluarga_aktif AS (
    SELECT DISTINCT ON (w.kartu_keluarga_id)
        w.id AS warga_id,
        w.kartu_keluarga_id,
        w.kode_warga,
        w.nama_lengkap AS nama_kepala_keluarga,
        w.jenis_kelamin,
        w.nomor_hp,
        w.status_tinggal,
        w.status_warga,
        w.kategori_iuran,
        w.keterangan_iuran,
        w.data_tambahan
    FROM warga w
    WHERE w.status_warga = 'AKTIF'
    ORDER BY
        w.kartu_keluarga_id,
        (w.hubungan_keluarga = 'KEPALA_KELUARGA') DESC,
        w.dibuat_pada ASC
),
riwayat_penghuni AS (
    SELECT
        pp.properti_id,
        COUNT(*)::INTEGER AS jumlah_riwayat_penghuni
    FROM penghuni_properti pp
    GROUP BY pp.properti_id
)
SELECT
    p.organisasi_id,
    p.id AS properti_id,
    p.blok,
    p.nomor_rumah,
    p.jenis_properti,
    p.status_hunian,
    p.atribut_tambahan,
    pa.penghuni_properti_id,
    pa.jenis_hubungan,
    pa.tanggal_mulai_huni,
    kk.id AS kartu_keluarga_id,
    kk.nomor_kk,
    kka.warga_id,
    kka.kode_warga,
    kka.nama_kepala_keluarga,
    kka.jenis_kelamin,
    kka.nomor_hp,
    kka.status_tinggal,
    kka.status_warga,
    kka.kategori_iuran,
    kka.keterangan_iuran,
    kka.data_tambahan,
    COALESCE(rp.jumlah_riwayat_penghuni, 0)::INTEGER AS jumlah_riwayat_penghuni
FROM properti p
LEFT JOIN penghuni_aktif pa
    ON pa.properti_id = p.id
LEFT JOIN kartu_keluarga kk
    ON kk.id = pa.kartu_keluarga_id
LEFT JOIN kepala_keluarga_aktif kka
    ON kka.kartu_keluarga_id = kk.id
LEFT JOIN riwayat_penghuni rp
    ON rp.properti_id = p.id
WHERE p.aktif = TRUE;

COMMENT ON VIEW v_ringkasan_properti_hunian
    IS 'Daftar master seluruh properti aktif (termasuk RUMAH_TINGGAL KOSONG dan FASUM) beserta penghuni aktif, kepala keluarga, metadata demografi JSONB, dan jumlah total riwayat penghuni.';

COMMIT;
