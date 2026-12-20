-- =============================================================================
-- kas-rt-svelte — Indeks & View Analitik PostgreSQL 14+ (100% Idempotent)
-- File: database/02_views_and_indexes.sql
-- Prasyarat: database/01_schema.sql sudah dijalankan.
-- =============================================================================

-- =============================================================================
-- 1. INDEKS RELASI (FK), FILTER KOMPOSIT & PARTIAL UNIQUE INDEXES
-- =============================================================================

-- Bagian A: organisasi
CREATE INDEX IF NOT EXISTS idx_organisasi_induk_id
    ON organisasi (induk_id)
    WHERE induk_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_organisasi_jenis_aktif
    ON organisasi (jenis, aktif);

-- Bagian B: properti, kartu_keluarga, penghuni_properti
CREATE INDEX IF NOT EXISTS idx_properti_org_blok_status
    ON properti (organisasi_id, blok, status_hunian);

CREATE INDEX IF NOT EXISTS idx_kartu_keluarga_org_aktif
    ON kartu_keluarga (organisasi_id, aktif);

CREATE INDEX IF NOT EXISTS idx_penghuni_properti_properti_aktif
    ON penghuni_properti (properti_id, aktif);

CREATE INDEX IF NOT EXISTS idx_penghuni_properti_kk_aktif
    ON penghuni_properti (kartu_keluarga_id, aktif);

-- Mencegah duplikasi relasi aktif antara properti dan kartu_keluarga yang sama
CREATE UNIQUE INDEX IF NOT EXISTS uq_penghuni_properti_aktif_pair
    ON penghuni_properti (properti_id, kartu_keluarga_id)
    WHERE aktif = TRUE;

-- Bagian C: pengguna, warga, jabatan, pengurus_organisasi
CREATE INDEX IF NOT EXISTS idx_pengguna_peran_aktif
    ON pengguna (peran_sistem, aktif);

CREATE INDEX IF NOT EXISTS idx_warga_org_status
    ON warga (organisasi_id, status_warga);

CREATE INDEX IF NOT EXISTS idx_warga_kartu_keluarga_id
    ON warga (kartu_keluarga_id);

CREATE INDEX IF NOT EXISTS idx_jabatan_org_aktif
    ON jabatan (organisasi_id, aktif);

CREATE INDEX IF NOT EXISTS idx_pengurus_org_aktif
    ON pengurus_organisasi (organisasi_id, aktif, mulai_menjabat DESC);

CREATE INDEX IF NOT EXISTS idx_pengurus_warga_id
    ON pengurus_organisasi (warga_id);

CREATE INDEX IF NOT EXISTS idx_pengurus_jabatan_id
    ON pengurus_organisasi (jabatan_id);

-- Bagian D: akun_kas, jenis_iuran, tagihan, buku_kas, serah_terima_periode
CREATE INDEX IF NOT EXISTS idx_akun_kas_org_aktif
    ON akun_kas (organisasi_id, aktif);

CREATE INDEX IF NOT EXISTS idx_jenis_iuran_org_aktif
    ON jenis_iuran (organisasi_id, aktif);

CREATE INDEX IF NOT EXISTS idx_tagihan_org_periode_status
    ON tagihan (organisasi_id, tahun_periode, bulan_periode, status);

CREATE INDEX IF NOT EXISTS idx_tagihan_jenis_iuran_id
    ON tagihan (jenis_iuran_id);

CREATE INDEX IF NOT EXISTS idx_tagihan_properti_id
    ON tagihan (properti_id)
    WHERE properti_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tagihan_kk_id
    ON tagihan (kartu_keluarga_id)
    WHERE kartu_keluarga_id IS NOT NULL;

-- Mencegah tagihan aktif ganda untuk KK + jenis iuran + periode yang sama
CREATE UNIQUE INDEX IF NOT EXISTS uq_tagihan_aktif_kk_periode
    ON tagihan (organisasi_id, jenis_iuran_id, kartu_keluarga_id, tahun_periode, COALESCE(bulan_periode, 0))
    WHERE kartu_keluarga_id IS NOT NULL AND status <> 'DIBATALKAN';

CREATE INDEX IF NOT EXISTS idx_buku_kas_org_tanggal
    ON buku_kas (organisasi_id, tanggal_transaksi DESC);

CREATE INDEX IF NOT EXISTS idx_buku_kas_org_jenis_kategori_periode
    ON buku_kas (organisasi_id, jenis_transaksi, kategori, tahun_periode, bulan_periode);

CREATE INDEX IF NOT EXISTS idx_buku_kas_akun_kas_id
    ON buku_kas (akun_kas_id);

CREATE INDEX IF NOT EXISTS idx_buku_kas_tagihan_id
    ON buku_kas (tagihan_id)
    WHERE tagihan_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_buku_kas_warga_id
    ON buku_kas (warga_id)
    WHERE warga_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_buku_kas_kode_transfer
    ON buku_kas (kode_transfer)
    WHERE kode_transfer IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_buku_kas_dicatat_oleh
    ON buku_kas (dicatat_oleh)
    WHERE dicatat_oleh IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_serah_terima_org_tanggal
    ON serah_terima_periode (organisasi_id, tanggal_tutup_buku DESC, status);

CREATE INDEX IF NOT EXISTS idx_serah_terima_pengurus_lama
    ON serah_terima_periode (pengurus_lama_id)
    WHERE pengurus_lama_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_serah_terima_pengurus_baru
    ON serah_terima_periode (pengurus_baru_id)
    WHERE pengurus_baru_id IS NOT NULL;

-- Bagian E: template_surat, pengajuan_surat, laporan_warga, kendaraan, pengumuman
CREATE INDEX IF NOT EXISTS idx_template_surat_org_aktif
    ON template_surat (organisasi_id, aktif);

CREATE INDEX IF NOT EXISTS idx_pengajuan_surat_org_status_tanggal
    ON pengajuan_surat (organisasi_id, status, tanggal_pengajuan DESC);

CREATE INDEX IF NOT EXISTS idx_pengajuan_surat_warga_id
    ON pengajuan_surat (warga_id)
    WHERE warga_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pengajuan_surat_template_id
    ON pengajuan_surat (template_surat_id)
    WHERE template_surat_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pengajuan_surat_disetujui_oleh
    ON pengajuan_surat (disetujui_oleh)
    WHERE disetujui_oleh IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_laporan_warga_org_status_tanggal
    ON laporan_warga (organisasi_id, status, tanggal_laporan DESC);

CREATE INDEX IF NOT EXISTS idx_laporan_warga_pelapor_id
    ON laporan_warga (pelapor_id)
    WHERE pelapor_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_laporan_warga_ditangani_oleh
    ON laporan_warga (ditangani_oleh)
    WHERE ditangani_oleh IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_kendaraan_properti_id
    ON kendaraan (properti_id);

CREATE INDEX IF NOT EXISTS idx_kendaraan_warga_id
    ON kendaraan (warga_id)
    WHERE warga_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pengumuman_org_pin_tanggal
    ON pengumuman (organisasi_id, disematkan DESC, tanggal DESC);

CREATE INDEX IF NOT EXISTS idx_pengumuman_dibuat_oleh
    ON pengumuman (dibuat_oleh)
    WHERE dibuat_oleh IS NOT NULL;

-- Bagian F: aset, peminjaman_aset, umkm, agenda_kegiatan
CREATE INDEX IF NOT EXISTS idx_aset_org_kategori
    ON aset (organisasi_id, kategori);

CREATE INDEX IF NOT EXISTS idx_peminjaman_aset_org_status_tanggal
    ON peminjaman_aset (organisasi_id, status, tanggal_pinjam DESC);

CREATE INDEX IF NOT EXISTS idx_peminjaman_aset_aset_id
    ON peminjaman_aset (aset_id);

CREATE INDEX IF NOT EXISTS idx_peminjaman_aset_warga_id
    ON peminjaman_aset (warga_id)
    WHERE warga_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_peminjaman_aset_disetujui_oleh
    ON peminjaman_aset (disetujui_oleh)
    WHERE disetujui_oleh IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_umkm_org_status_kategori
    ON umkm (organisasi_id, status, kategori_usaha);

CREATE INDEX IF NOT EXISTS idx_umkm_warga_id
    ON umkm (warga_id)
    WHERE warga_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_agenda_kegiatan_org_status_waktu
    ON agenda_kegiatan (organisasi_id, status, waktu_mulai DESC);

CREATE INDEX IF NOT EXISTS idx_agenda_kegiatan_dibuat_oleh
    ON agenda_kegiatan (dibuat_oleh)
    WHERE dibuat_oleh IS NOT NULL;

-- Indeks GIN selektif pada JSONB pengaturan organisasi (opsional untuk pencarian key/value)
CREATE INDEX IF NOT EXISTS idx_organisasi_pengaturan_gin
    ON organisasi USING GIN (pengaturan);

-- =============================================================================
-- 2. ANALYTICAL VIEWS (KOLOM EKSPLISIT)
-- =============================================================================

-- View 1: Ringkasan saldo & arus kas per organisasi dan akun kas
-- Memisahkan SALDO_AWAL dari PEMASUKAN sesuai Skenario A perancangan database.
CREATE OR REPLACE VIEW v_ringkasan_kas_organisasi AS
SELECT
    o.id AS organisasi_id,
    o.kode AS kode_organisasi,
    o.nama AS nama_organisasi,
    ak.id AS akun_kas_id,
    ak.kode_akun,
    ak.nama_akun,
    ak.jenis_akun,
    ak.aktif AS akun_aktif,
    COALESCE(
        SUM(CASE WHEN bk.jenis_transaksi = 'SALDO_AWAL' THEN bk.nominal ELSE 0 END),
        0
    )::NUMERIC(15,2) AS saldo_awal,
    COALESCE(
        SUM(CASE WHEN bk.jenis_transaksi = 'PEMASUKAN' THEN bk.nominal ELSE 0 END),
        0
    )::NUMERIC(15,2) AS total_pemasukan,
    COALESCE(
        SUM(CASE WHEN bk.jenis_transaksi = 'PENGELUARAN' THEN bk.nominal ELSE 0 END),
        0
    )::NUMERIC(15,2) AS total_pengeluaran,
    COALESCE(
        SUM(CASE WHEN bk.jenis_transaksi = 'TRANSFER' THEN bk.nominal ELSE 0 END),
        0
    )::NUMERIC(15,2) AS net_transfer,
    COALESCE(
        SUM(
            CASE
                WHEN bk.jenis_transaksi IN ('SALDO_AWAL', 'PEMASUKAN', 'TRANSFER') THEN bk.nominal
                WHEN bk.jenis_transaksi = 'PENGELUARAN' THEN -bk.nominal
                ELSE 0
            END
        ),
        0
    )::NUMERIC(15,2) AS saldo_berjalan,
    COUNT(bk.id)::INTEGER AS jumlah_transaksi,
    MAX(bk.tanggal_transaksi) AS transaksi_terakhir
FROM organisasi o
INNER JOIN akun_kas ak
    ON ak.organisasi_id = o.id
LEFT JOIN buku_kas bk
    ON bk.organisasi_id = o.id
   AND bk.akun_kas_id = ak.id
GROUP BY
    o.id,
    o.kode,
    o.nama,
    ak.id,
    ak.kode_akun,
    ak.nama_akun,
    ak.jenis_akun,
    ak.aktif;

COMMENT ON VIEW v_ringkasan_kas_organisasi
    IS 'Agregasi saldo_awal, total_pemasukan, total_pengeluaran, net_transfer, dan saldo_berjalan per organisasi & akun kas.';

-- View 2: Matriks ceklist iuran bulanan 12 bulan untuk CeklistIuranPage.svelte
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
   AND bk.warga_id = w.id
   AND bk.jenis_transaksi = 'PEMASUKAN'
   AND bk.kategori = 'Iuran Bulanan'
   AND bk.tahun_periode = tt.tahun_periode
WHERE w.status_warga = 'AKTIF'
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
    IS 'Matriks status pembayaran Iuran Bulanan (jan-des) per warga aktif dan tahun periode untuk CeklistIuranPage.svelte.';
