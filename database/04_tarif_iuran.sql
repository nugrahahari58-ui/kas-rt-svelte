-- =============================================================================
-- kas-rt-svelte — Master Tarif Iuran (from_date - to_date) & Ceklist Bayar
-- PostgreSQL 14+ (DB-First, 100% Idempotent)
-- File: database/04_tarif_iuran.sql
-- Prasyarat: database/01_schema.sql, database/02_views_and_indexes.sql, dan
--            database/03_seed.sql sudah dijalankan.
-- Deskripsi:
--   1. Tabel tarif_iuran dengan rentang berlaku_mulai (from_date) dan
--      berlaku_sampai (to_date, NULL = berlaku seterusnya).
--   2. Kolom audit tagihan.tarif_iuran_id (FK -> tarif_iuran.id).
--   3. Trigger anti-overlap murni PL/pgSQL (tanpa ekstensi btree_gist).
--   4. Fungsi fn_get_nominal_iuran() untuk lookup tarif berdasarkan tanggal.
--   5. Fungsi fn_ceklist_bayar_iuran() untuk pencatatan bayar atomik
--      (upsert tagihan LUNAS + insert buku_kas PEMASUKAN).
--   6. Indeks komposit/parsial & seed tarif 2025 (Rp 40.000) dan 2026+ (Rp 50.000).
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. TABEL tarif_iuran (Master Tarif Berbasis Rentang Tanggal)
-- =============================================================================

CREATE TABLE IF NOT EXISTS tarif_iuran (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id   UUID            NOT NULL REFERENCES organisasi(id) ON DELETE CASCADE,
    jenis_iuran_id  UUID            NOT NULL REFERENCES jenis_iuran(id) ON DELETE CASCADE,
    nominal         NUMERIC(15,2)   NOT NULL,
    berlaku_mulai   DATE            NOT NULL,
    berlaku_sampai  DATE,
    keterangan      TEXT,
    aktif           BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_tarif_iuran_nominal CHECK (nominal > 0),
    CONSTRAINT ck_tarif_iuran_rentang CHECK (
        berlaku_sampai IS NULL OR berlaku_sampai >= berlaku_mulai
    )
);

COMMENT ON TABLE tarif_iuran
    IS 'Master histori & tarif aktif iuran per jenis_iuran berdasarkan rentang tanggal berlaku (from_date - to_date).';

COMMENT ON COLUMN tarif_iuran.berlaku_mulai
    IS 'Tanggal mulai berlakunya tarif (from_date, inklusif).';

COMMENT ON COLUMN tarif_iuran.berlaku_sampai
    IS 'Tanggal berakhirnya tarif (to_date, inklusif; NULL berarti berlaku seterusnya).';

DROP TRIGGER IF EXISTS trg_tarif_iuran_diperbarui_pada ON tarif_iuran;
CREATE TRIGGER trg_tarif_iuran_diperbarui_pada
    BEFORE UPDATE ON tarif_iuran
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

-- =============================================================================
-- 2. KOLOM AUDIT tarif_iuran_id PADA TABEL tagihan
-- =============================================================================

ALTER TABLE tagihan
    ADD COLUMN IF NOT EXISTS tarif_iuran_id UUID REFERENCES tarif_iuran(id) ON DELETE SET NULL;

COMMENT ON COLUMN tagihan.tarif_iuran_id
    IS 'Referensi audit ke baris tarif_iuran yang digunakan saat tagihan/pembayaran dicatat.';

-- =============================================================================
-- 3. TRIGGER ANTI-OVERLAP RENTANG TANGGAL & VALIDASI ORGANISASI (PL/pgSQL)
-- =============================================================================

CREATE OR REPLACE FUNCTION fn_cek_overlap_tarif_iuran()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_jenis_org_id UUID;
    v_konflik_id   UUID;
BEGIN
    -- Validasi kesesuaian organisasi_id antara tarif_iuran dan jenis_iuran
    SELECT ji.organisasi_id
    INTO v_jenis_org_id
    FROM jenis_iuran ji
    WHERE ji.id = NEW.jenis_iuran_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Jenis iuran dengan id % tidak ditemukan.', NEW.jenis_iuran_id;
    END IF;

    IF v_jenis_org_id <> NEW.organisasi_id THEN
        RAISE EXCEPTION 'organisasi_id (%) pada tarif_iuran tidak sesuai dengan organisasi_id (%) pada jenis_iuran %.',
            NEW.organisasi_id, v_jenis_org_id, NEW.jenis_iuran_id;
    END IF;

    -- Cek anti-overlap hanya untuk baris tarif yang aktif
    IF NEW.aktif = TRUE THEN
        -- Kunci transaksi per jenis_iuran untuk mencegah race condition overlap
        PERFORM pg_advisory_xact_lock(hashtext('tarif_iuran:' || NEW.jenis_iuran_id::TEXT));

        SELECT ti.id
        INTO v_konflik_id
        FROM tarif_iuran ti
        WHERE ti.jenis_iuran_id = NEW.jenis_iuran_id
          AND ti.aktif = TRUE
          AND ti.id IS DISTINCT FROM NEW.id
          AND daterange(ti.berlaku_mulai, ti.berlaku_sampai, '[]')
              && daterange(NEW.berlaku_mulai, NEW.berlaku_sampai, '[]')
        LIMIT 1;

        IF FOUND THEN
            RAISE EXCEPTION 'Rentang tanggal tarif (% s/d %) tumpang tindih dengan tarif aktif lain (id: %) untuk jenis_iuran %.',
                NEW.berlaku_mulai,
                COALESCE(NEW.berlaku_sampai::TEXT, 'seterusnya'),
                v_konflik_id,
                NEW.jenis_iuran_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION fn_cek_overlap_tarif_iuran()
    IS 'Memvalidasi kecocokan organisasi_id dan mencegah tumpang tindih rentang tanggal tarif aktif pada jenis_iuran yang sama tanpa ekstensi eksternal.';

DROP TRIGGER IF EXISTS trg_tarif_iuran_cek_overlap ON tarif_iuran;
CREATE TRIGGER trg_tarif_iuran_cek_overlap
    BEFORE INSERT OR UPDATE ON tarif_iuran
    FOR EACH ROW EXECUTE FUNCTION fn_cek_overlap_tarif_iuran();

-- =============================================================================
-- 4. FUNGSI LOOKUP NOMINAL IURAN BERDASARKAN TANGGAL
-- =============================================================================

CREATE OR REPLACE FUNCTION fn_get_nominal_iuran(
    p_jenis_iuran_id UUID,
    p_tanggal        DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
    tarif_iuran_id UUID,
    nominal        NUMERIC(15,2)
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_tanggal DATE := COALESCE(p_tanggal, CURRENT_DATE);
BEGIN
    RETURN QUERY
    SELECT
        ti.id AS tarif_iuran_id,
        ti.nominal
    FROM tarif_iuran ti
    WHERE ti.jenis_iuran_id = p_jenis_iuran_id
      AND ti.aktif = TRUE
      AND v_tanggal >= ti.berlaku_mulai
      AND (ti.berlaku_sampai IS NULL OR v_tanggal <= ti.berlaku_sampai)
    ORDER BY ti.berlaku_mulai DESC
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN QUERY
        SELECT
            NULL::UUID AS tarif_iuran_id,
            ji.nominal_standar AS nominal
        FROM jenis_iuran ji
        WHERE ji.id = p_jenis_iuran_id;
    END IF;
END;
$$;

COMMENT ON FUNCTION fn_get_nominal_iuran(UUID, DATE)
    IS 'Mengembalikan (tarif_iuran_id, nominal) aktif sesuai p_tanggal, dengan fallback ke jenis_iuran.nominal_standar jika belum ada tarif rentang tanggal.';

-- =============================================================================
-- 5. FUNGSI ATOMIK CEKLIST BAYAR IURAN (UPSERT tagihan + INSERT buku_kas)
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

    -- 5. Resolusi properti aktif (opsional) dari penghuni_properti
    SELECT pp.properti_id
    INTO v_properti_id
    FROM penghuni_properti pp
    WHERE pp.kartu_keluarga_id = v_kartu_keluarga_id
      AND pp.aktif = TRUE
    ORDER BY pp.tanggal_mulai DESC, pp.dibuat_pada DESC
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

    -- 8. Generate kode_transaksi unik & insert PEMASUKAN ke buku_kas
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
    IS 'Mencatat pembayaran ceklist iuran secara atomik: lookup tarif periode via fn_get_nominal_iuran(), upsert tagihan LUNAS (tolak jika sudah LUNAS), dan insert PEMASUKAN ke buku_kas.';

-- =============================================================================
-- 6. INDEKS KOMPOSIT & PARSIAL
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_tarif_iuran_org_jenis
    ON tarif_iuran (organisasi_id, jenis_iuran_id, berlaku_mulai DESC);

CREATE INDEX IF NOT EXISTS idx_tarif_iuran_aktif_range
    ON tarif_iuran (jenis_iuran_id, berlaku_mulai, berlaku_sampai)
    WHERE aktif = TRUE;

CREATE INDEX IF NOT EXISTS idx_tagihan_tarif_iuran_id
    ON tagihan (tarif_iuran_id);

-- =============================================================================
-- 7. SEED DATA AWAL TARIF IURAN (RT 01 / RW 02 — Iuran Bulanan, 100% Idempotent)
-- =============================================================================

INSERT INTO tarif_iuran (
    id,
    organisasi_id,
    jenis_iuran_id,
    nominal,
    berlaku_mulai,
    berlaku_sampai,
    keterangan,
    aktif
)
VALUES
    (
        '43000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '41000000-0000-4000-8000-000000000001'::uuid,
        40000.00,
        DATE '2025-01-01',
        DATE '2025-12-31',
        'Tarif Iuran Bulanan Tahun 2025',
        TRUE
    ),
    (
        '43000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '41000000-0000-4000-8000-000000000001'::uuid,
        50000.00,
        DATE '2026-01-01',
        NULL,
        'Tarif Iuran Bulanan Tahun 2026 (Berlaku Saat Ini)',
        TRUE
    )
ON CONFLICT (id) DO NOTHING;

COMMIT;
