-- =============================================================================
-- kas-rt-svelte — Skema Database PostgreSQL 14+ (DB-First, 100% Idempotent)
-- File: database/01_schema.sql
-- Deskripsi: 22 tabel inti (Bagian A–F) dengan UUID PK (gen_random_uuid()),
--            TIMESTAMPTZ, NUMERIC(15,2), JSONB, CHECK constraints ketat,
--            dan trigger otomatis diperbarui_pada.
-- =============================================================================

-- =============================================================================
-- 0. FUNGSI TRIGGER UTILITAS (AUDIT diperbarui_pada)
-- =============================================================================

CREATE OR REPLACE FUNCTION fn_set_diperbarui_pada()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.diperbarui_pada := NOW();
    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION fn_set_diperbarui_pada()
    IS 'Mengisi otomatis kolom diperbarui_pada dengan NOW() setiap kali baris diperbarui.';

-- =============================================================================
-- BAGIAN A: HIERARKI WILAYAH (1 Tabel)
-- =============================================================================

CREATE TABLE IF NOT EXISTS organisasi (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    induk_id        UUID            REFERENCES organisasi(id) ON DELETE RESTRICT,
    kode            VARCHAR(30)     NOT NULL,
    jenis           VARCHAR(20)     NOT NULL,
    nama            VARCHAR(150)    NOT NULL,
    alamat          TEXT,
    pengaturan      JSONB           NOT NULL DEFAULT '{}'::jsonb,
    aktif           BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_organisasi_kode UNIQUE (kode),
    CONSTRAINT ck_organisasi_jenis CHECK (jenis IN ('PERUMAHAN', 'RW', 'RT', 'PAGUYUBAN')),
    CONSTRAINT ck_organisasi_bukan_induk_sendiri CHECK (induk_id IS NULL OR induk_id <> id)
);

COMMENT ON TABLE organisasi
    IS 'Hierarki wilayah/entitas (Perumahan, RW, RT, Paguyuban) beserta konfigurasi dinamis JSONB.';

DROP TRIGGER IF EXISTS trg_organisasi_diperbarui_pada ON organisasi;
CREATE TRIGGER trg_organisasi_diperbarui_pada
    BEFORE UPDATE ON organisasi
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

-- =============================================================================
-- BAGIAN B: DATA FISIK & HUNIAN (3 Tabel)
-- =============================================================================

CREATE TABLE IF NOT EXISTS properti (
    id               UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id    UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    blok             VARCHAR(20),
    nomor_rumah      VARCHAR(30)     NOT NULL,
    jenis_properti   VARCHAR(20)     NOT NULL DEFAULT 'RUMAH_TINGGAL',
    status_hunian    VARCHAR(20)     NOT NULL DEFAULT 'DIHUNI_PEMILIK',
    atribut_tambahan JSONB           NOT NULL DEFAULT '{}'::jsonb,
    aktif            BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_properti_org_nomor_rumah UNIQUE (organisasi_id, nomor_rumah),
    CONSTRAINT ck_properti_jenis CHECK (jenis_properti IN ('RUMAH_TINGGAL', 'KAVLING_KOSONG', 'RUKO', 'FASUM')),
    CONSTRAINT ck_properti_status_hunian CHECK (status_hunian IN ('DIHUNI_PEMILIK', 'DISEWAKAN', 'KOSONG'))
);

COMMENT ON TABLE properti
    IS 'Entitas fisik bangunan/kavling (rumah, ruko, kavling kosong, fasum) per organisasi.';

DROP TRIGGER IF EXISTS trg_properti_diperbarui_pada ON properti;
CREATE TRIGGER trg_properti_diperbarui_pada
    BEFORE UPDATE ON properti
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS kartu_keluarga (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id       UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    nomor_kk            VARCHAR(20)     NOT NULL,
    status_kependudukan VARCHAR(20)     NOT NULL DEFAULT 'WARGA_TETAP',
    aktif               BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada         TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_kartu_keluarga_org_nomor_kk UNIQUE (organisasi_id, nomor_kk),
    CONSTRAINT ck_kartu_keluarga_status CHECK (status_kependudukan IN ('WARGA_TETAP', 'DOMISILI'))
);

COMMENT ON TABLE kartu_keluarga
    IS 'Entitas sosial Kartu Keluarga (KK) terpisah dari bangunan fisik agar riwayat pindah rumah terjaga.';

DROP TRIGGER IF EXISTS trg_kartu_keluarga_diperbarui_pada ON kartu_keluarga;
CREATE TRIGGER trg_kartu_keluarga_diperbarui_pada
    BEFORE UPDATE ON kartu_keluarga
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS penghuni_properti (
    id                UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    properti_id       UUID            NOT NULL REFERENCES properti(id) ON DELETE RESTRICT,
    kartu_keluarga_id UUID            NOT NULL REFERENCES kartu_keluarga(id) ON DELETE RESTRICT,
    jenis_hubungan    VARCHAR(20)     NOT NULL DEFAULT 'PEMILIK',
    tanggal_mulai     DATE            NOT NULL DEFAULT CURRENT_DATE,
    tanggal_selesai   DATE,
    aktif             BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada   TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_penghuni_properti_hubungan CHECK (jenis_hubungan IN ('PEMILIK', 'PENYEWA', 'MENUMPANG')),
    CONSTRAINT ck_penghuni_properti_tanggal CHECK (tanggal_selesai IS NULL OR tanggal_selesai >= tanggal_mulai)
);

COMMENT ON TABLE penghuni_properti
    IS 'Relasi historis antara properti fisik dan Kartu Keluarga (pemilik, penyewa, menumpang).';

DROP TRIGGER IF EXISTS trg_penghuni_properti_diperbarui_pada ON penghuni_properti;
CREATE TRIGGER trg_penghuni_properti_diperbarui_pada
    BEFORE UPDATE ON penghuni_properti
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

-- =============================================================================
-- BAGIAN C: KEPENDUDUKAN, AUTENTIKASI & KEPENGURUSAN (4 Tabel)
-- =============================================================================

CREATE TABLE IF NOT EXISTS pengguna (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    username        VARCHAR(60)     NOT NULL,
    nama_lengkap    VARCHAR(150)    NOT NULL,
    email           VARCHAR(150),
    nomor_hp        VARCHAR(25),
    kata_sandi_hash TEXT            NOT NULL,
    peran_sistem    VARCHAR(20)     NOT NULL DEFAULT 'WARGA',
    aktif           BOOLEAN         NOT NULL DEFAULT TRUE,
    terakhir_login  TIMESTAMPTZ,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_pengguna_username UNIQUE (username),
    CONSTRAINT uq_pengguna_email UNIQUE (email),
    CONSTRAINT ck_pengguna_peran CHECK (peran_sistem IN ('SUPER_ADMIN', 'ADMIN', 'STAFF', 'WARGA'))
);

COMMENT ON TABLE pengguna
    IS 'Akun login aplikasi (password wajib disimpan sebagai hash kriptografis seperti bcrypt/Argon2).';

DROP TRIGGER IF EXISTS trg_pengguna_diperbarui_pada ON pengguna;
CREATE TRIGGER trg_pengguna_diperbarui_pada
    BEFORE UPDATE ON pengguna
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS warga (
    id                UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id     UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    kartu_keluarga_id UUID            NOT NULL REFERENCES kartu_keluarga(id) ON DELETE RESTRICT,
    pengguna_id       UUID            REFERENCES pengguna(id) ON DELETE SET NULL,
    kode_warga        VARCHAR(30)     NOT NULL,
    nik               VARCHAR(20)     NOT NULL,
    nama_lengkap      VARCHAR(150)    NOT NULL,
    jenis_kelamin     VARCHAR(15)     NOT NULL,
    tempat_lahir      VARCHAR(100),
    tanggal_lahir     DATE,
    hubungan_keluarga VARCHAR(30)     NOT NULL DEFAULT 'ANGGOTA_KELUARGA',
    nomor_hp          VARCHAR(25),
    agama             VARCHAR(30),
    pekerjaan         VARCHAR(100),
    status_perkawinan VARCHAR(25),
    status_tinggal    VARCHAR(20)     NOT NULL DEFAULT 'TETAP',
    status_warga      VARCHAR(20)     NOT NULL DEFAULT 'AKTIF',
    data_tambahan     JSONB           NOT NULL DEFAULT '{}'::jsonb,
    dibuat_pada       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada   TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_warga_pengguna_id UNIQUE (pengguna_id),
    CONSTRAINT uq_warga_org_kode UNIQUE (organisasi_id, kode_warga),
    CONSTRAINT uq_warga_org_nik UNIQUE (organisasi_id, nik),
    CONSTRAINT ck_warga_jenis_kelamin CHECK (jenis_kelamin IN ('LAKI_LAKI', 'PEREMPUAN')),
    CONSTRAINT ck_warga_hubungan CHECK (hubungan_keluarga IN ('KEPALA_KELUARGA', 'ISTRI', 'ANAK', 'ANGGOTA_KELUARGA', 'LAINNYA')),
    CONSTRAINT ck_warga_status_perkawinan CHECK (
        status_perkawinan IS NULL
        OR status_perkawinan IN ('BELUM_MENIKAH', 'MENIKAH', 'CERAI_HIDUP', 'CERAI_MATI')
    ),
    CONSTRAINT ck_warga_status_tinggal CHECK (status_tinggal IN ('TETAP', 'KONTRAK', 'KOST', 'DOMISILI')),
    CONSTRAINT ck_warga_status_warga CHECK (status_warga IN ('AKTIF', 'PINDAH', 'MENINGGAL'))
);

COMMENT ON TABLE warga
    IS 'Data individu kependudukan yang terikat pada Kartu Keluarga dan organisasi.';

DROP TRIGGER IF EXISTS trg_warga_diperbarui_pada ON warga;
CREATE TRIGGER trg_warga_diperbarui_pada
    BEFORE UPDATE ON warga
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS jabatan (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id   UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    nama_jabatan    VARCHAR(100)    NOT NULL,
    hak_akses       JSONB           NOT NULL DEFAULT '{}'::jsonb,
    aktif           BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_jabatan_org_nama UNIQUE (organisasi_id, nama_jabatan)
);

COMMENT ON TABLE jabatan
    IS 'Master jabatan kepengurusan dinamis (Ketua RT, Bendahara, Sekretaris, dll.) beserta hak akses JSONB.';

DROP TRIGGER IF EXISTS trg_jabatan_diperbarui_pada ON jabatan;
CREATE TRIGGER trg_jabatan_diperbarui_pada
    BEFORE UPDATE ON jabatan
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS pengurus_organisasi (
    id               UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id    UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    warga_id         UUID            NOT NULL REFERENCES warga(id) ON DELETE RESTRICT,
    jabatan_id       UUID            NOT NULL REFERENCES jabatan(id) ON DELETE RESTRICT,
    mulai_menjabat   DATE            NOT NULL,
    selesai_menjabat DATE,
    aktif            BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_pengurus_periode CHECK (selesai_menjabat IS NULL OR selesai_menjabat >= mulai_menjabat)
);

COMMENT ON TABLE pengurus_organisasi
    IS 'Riwayat kepengurusan berbasis periode agar estafet pengurus tercatat rapi.';

DROP TRIGGER IF EXISTS trg_pengurus_organisasi_diperbarui_pada ON pengurus_organisasi;
CREATE TRIGGER trg_pengurus_organisasi_diperbarui_pada
    BEFORE UPDATE ON pengurus_organisasi
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

-- =============================================================================
-- BAGIAN D: KEUANGAN, IURAN & TUTUP BUKU (5 Tabel)
-- =============================================================================

CREATE TABLE IF NOT EXISTS akun_kas (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id   UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    kode_akun       VARCHAR(30)     NOT NULL,
    nama_akun       VARCHAR(100)    NOT NULL,
    jenis_akun      VARCHAR(20)     NOT NULL DEFAULT 'TUNAI',
    nomor_rekening  VARCHAR(50),
    saldo_awal      NUMERIC(15,2)   NOT NULL DEFAULT 0,
    aktif           BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_akun_kas_org_kode UNIQUE (organisasi_id, kode_akun),
    CONSTRAINT ck_akun_kas_jenis CHECK (jenis_akun IN ('TUNAI', 'BANK', 'EWALLET')),
    CONSTRAINT ck_akun_kas_saldo_awal CHECK (saldo_awal >= 0)
);

COMMENT ON TABLE akun_kas
    IS 'Dompet/rekening kas organisasi (Kas Tunai RT, Rekening Bank RT, E-Wallet).';

DROP TRIGGER IF EXISTS trg_akun_kas_diperbarui_pada ON akun_kas;
CREATE TRIGGER trg_akun_kas_diperbarui_pada
    BEFORE UPDATE ON akun_kas
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS jenis_iuran (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id   UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    nama_iuran      VARCHAR(100)    NOT NULL,
    frekuensi       VARCHAR(20)     NOT NULL DEFAULT 'BULANAN',
    nominal_standar NUMERIC(15,2)   NOT NULL,
    target_tagihan  VARCHAR(20)     NOT NULL DEFAULT 'KARTU_KELUARGA',
    aturan_khusus   JSONB           NOT NULL DEFAULT '{}'::jsonb,
    aktif           BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_jenis_iuran_org_nama UNIQUE (organisasi_id, nama_iuran),
    CONSTRAINT ck_jenis_iuran_frekuensi CHECK (frekuensi IN ('BULANAN', 'TAHUNAN', 'INSIDENTAL')),
    CONSTRAINT ck_jenis_iuran_nominal CHECK (nominal_standar >= 0),
    CONSTRAINT ck_jenis_iuran_target CHECK (target_tagihan IN ('PROPERTI', 'KARTU_KELUARGA'))
);

COMMENT ON TABLE jenis_iuran
    IS 'Master jenis iuran warga (bulanan, tahunan, insidental) beserta nominal standar dan target tagihan.';

DROP TRIGGER IF EXISTS trg_jenis_iuran_diperbarui_pada ON jenis_iuran;
CREATE TRIGGER trg_jenis_iuran_diperbarui_pada
    BEFORE UPDATE ON jenis_iuran
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS tagihan (
    id                UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id     UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    jenis_iuran_id    UUID            NOT NULL REFERENCES jenis_iuran(id) ON DELETE RESTRICT,
    properti_id       UUID            REFERENCES properti(id) ON DELETE RESTRICT,
    kartu_keluarga_id UUID            REFERENCES kartu_keluarga(id) ON DELETE RESTRICT,
    bulan_periode     SMALLINT,
    tahun_periode     SMALLINT        NOT NULL,
    nominal           NUMERIC(15,2)   NOT NULL,
    jatuh_tempo       DATE,
    status            VARCHAR(20)     NOT NULL DEFAULT 'BELUM_BAYAR',
    dibuat_pada       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada   TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_tagihan_target CHECK (properti_id IS NOT NULL OR kartu_keluarga_id IS NOT NULL),
    CONSTRAINT ck_tagihan_bulan CHECK (bulan_periode IS NULL OR bulan_periode BETWEEN 1 AND 12),
    CONSTRAINT ck_tagihan_tahun CHECK (tahun_periode BETWEEN 2000 AND 2100),
    CONSTRAINT ck_tagihan_nominal CHECK (nominal > 0),
    CONSTRAINT ck_tagihan_status CHECK (status IN ('BELUM_BAYAR', 'SEBAGIAN', 'LUNAS', 'DIBATALKAN'))
);

COMMENT ON TABLE tagihan
    IS 'Tagihan iuran per periode yang ditujukan ke properti atau Kartu Keluarga.';

DROP TRIGGER IF EXISTS trg_tagihan_diperbarui_pada ON tagihan;
CREATE TRIGGER trg_tagihan_diperbarui_pada
    BEFORE UPDATE ON tagihan
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS buku_kas (
    id                UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id     UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    akun_kas_id       UUID            NOT NULL REFERENCES akun_kas(id) ON DELETE RESTRICT,
    tagihan_id        UUID            REFERENCES tagihan(id) ON DELETE SET NULL,
    warga_id          UUID            REFERENCES warga(id) ON DELETE SET NULL,
    kode_transaksi    VARCHAR(40)     NOT NULL,
    kode_transfer     VARCHAR(40),
    jenis_transaksi   VARCHAR(20)     NOT NULL,
    kategori          VARCHAR(80)     NOT NULL,
    nama_pembayar     VARCHAR(150),
    bulan_periode     SMALLINT,
    tahun_periode     SMALLINT,
    nominal           NUMERIC(15,2)   NOT NULL,
    tanggal_transaksi DATE            NOT NULL,
    keterangan        TEXT,
    url_bukti         TEXT,
    dicatat_oleh      UUID            REFERENCES pengguna(id) ON DELETE SET NULL,
    dibuat_pada       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada   TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_buku_kas_org_kode UNIQUE (organisasi_id, kode_transaksi),
    CONSTRAINT ck_buku_kas_jenis CHECK (jenis_transaksi IN ('SALDO_AWAL', 'PEMASUKAN', 'PENGELUARAN', 'TRANSFER')),
    CONSTRAINT ck_buku_kas_nominal CHECK (
        (jenis_transaksi = 'TRANSFER' AND nominal <> 0)
        OR (jenis_transaksi <> 'TRANSFER' AND nominal > 0)
    ),
    CONSTRAINT ck_buku_kas_transfer_kode CHECK (jenis_transaksi <> 'TRANSFER' OR kode_transfer IS NOT NULL),
    CONSTRAINT ck_buku_kas_bulan CHECK (bulan_periode IS NULL OR bulan_periode BETWEEN 1 AND 12),
    CONSTRAINT ck_buku_kas_tahun CHECK (tahun_periode IS NULL OR tahun_periode BETWEEN 2000 AND 2100)
);

COMMENT ON TABLE buku_kas
    IS 'Buku besar transaksi kas (SALDO_AWAL terpisah dari PEMASUKAN; TRANSFER memakai 2 baris bertanda +/- dengan kode_transfer sama).';

DROP TRIGGER IF EXISTS trg_buku_kas_diperbarui_pada ON buku_kas;
CREATE TRIGGER trg_buku_kas_diperbarui_pada
    BEFORE UPDATE ON buku_kas
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS serah_terima_periode (
    id                 UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id      UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    pengurus_lama_id   UUID            REFERENCES pengurus_organisasi(id) ON DELETE RESTRICT,
    pengurus_baru_id   UUID            REFERENCES pengurus_organisasi(id) ON DELETE RESTRICT,
    tanggal_tutup_buku DATE            NOT NULL,
    saldo_sistem       NUMERIC(15,2)   NOT NULL DEFAULT 0,
    saldo_aktual       NUMERIC(15,2)   NOT NULL DEFAULT 0,
    catatan_selisih    TEXT,
    url_berita_acara   TEXT,
    status             VARCHAR(20)     NOT NULL DEFAULT 'DRAF',
    dibuat_pada        TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada    TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_serah_terima_status CHECK (status IN ('DRAF', 'DISAHKAN'))
);

COMMENT ON TABLE serah_terima_periode
    IS 'Berita acara tutup buku dan estafet saldo antar periode kepengurusan (Skenario B).';

DROP TRIGGER IF EXISTS trg_serah_terima_periode_diperbarui_pada ON serah_terima_periode;
CREATE TRIGGER trg_serah_terima_periode_diperbarui_pada
    BEFORE UPDATE ON serah_terima_periode
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

-- =============================================================================
-- BAGIAN E: ADMINISTRASI SURAT, PENGADUAN, KENDARAAN & PENGUMUMAN (5 Tabel)
-- =============================================================================

CREATE TABLE IF NOT EXISTS template_surat (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id   UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    kode_surat      VARCHAR(40)     NOT NULL,
    nama_surat      VARCHAR(150)    NOT NULL,
    isi_template    TEXT            NOT NULL,
    kolom_isian     JSONB           NOT NULL DEFAULT '[]'::jsonb,
    aktif           BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_template_surat_org_kode UNIQUE (organisasi_id, kode_surat)
);

COMMENT ON TABLE template_surat
    IS 'Master template surat pengantar RT/RW beserta definisi kolom isian dinamis JSONB.';

DROP TRIGGER IF EXISTS trg_template_surat_diperbarui_pada ON template_surat;
CREATE TRIGGER trg_template_surat_diperbarui_pada
    BEFORE UPDATE ON template_surat
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS pengajuan_surat (
    id                UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id     UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    warga_id          UUID            REFERENCES warga(id) ON DELETE SET NULL,
    template_surat_id UUID            REFERENCES template_surat(id) ON DELETE SET NULL,
    kode_tiket        VARCHAR(40)     NOT NULL,
    tanggal_pengajuan DATE            NOT NULL DEFAULT CURRENT_DATE,
    jenis_layanan     VARCHAR(120)    NOT NULL,
    nama_pemohon      VARCHAR(150)    NOT NULL,
    no_wa             VARCHAR(25)     NOT NULL,
    nik_no_rumah      VARCHAR(100),
    nomor_surat       VARCHAR(80),
    keperluan         TEXT,
    data_isian        JSONB           NOT NULL DEFAULT '{}'::jsonb,
    status            VARCHAR(20)     NOT NULL DEFAULT 'PENDING',
    disetujui_oleh    UUID            REFERENCES pengguna(id) ON DELETE SET NULL,
    url_dokumen_sah   TEXT,
    dibuat_pada       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada   TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_pengajuan_surat_org_tiket UNIQUE (organisasi_id, kode_tiket),
    CONSTRAINT ck_pengajuan_surat_status CHECK (status IN ('PENDING', 'DIPROSES', 'SELESAI', 'DITOLAK'))
);

COMMENT ON TABLE pengajuan_surat
    IS 'Tiket permohonan surat warga; warga_id & template_surat_id nullable untuk pengajuan publik tanpa login.';

DROP TRIGGER IF EXISTS trg_pengajuan_surat_diperbarui_pada ON pengajuan_surat;
CREATE TRIGGER trg_pengajuan_surat_diperbarui_pada
    BEFORE UPDATE ON pengajuan_surat
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS laporan_warga (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id   UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    pelapor_id      UUID            REFERENCES warga(id) ON DELETE SET NULL,
    kode_tiket      VARCHAR(40)     NOT NULL,
    tanggal_laporan DATE            NOT NULL DEFAULT CURRENT_DATE,
    kategori        VARCHAR(80)     NOT NULL,
    nama_pelapor    VARCHAR(150)    NOT NULL,
    no_wa           VARCHAR(25),
    lokasi_kejadian VARCHAR(200),
    judul           VARCHAR(200)    NOT NULL,
    deskripsi       TEXT            NOT NULL,
    url_foto        JSONB           NOT NULL DEFAULT '[]'::jsonb,
    status          VARCHAR(20)     NOT NULL DEFAULT 'PENDING',
    ditangani_oleh  UUID            REFERENCES pengguna(id) ON DELETE SET NULL,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_laporan_warga_org_tiket UNIQUE (organisasi_id, kode_tiket),
    CONSTRAINT ck_laporan_warga_status CHECK (status IN ('PENDING', 'DIPROSES', 'SELESAI', 'DITOLAK'))
);

COMMENT ON TABLE laporan_warga
    IS 'Tiket pengaduan/saran warga; pelapor_id nullable untuk laporan publik dari LandingPage.';

DROP TRIGGER IF EXISTS trg_laporan_warga_diperbarui_pada ON laporan_warga;
CREATE TRIGGER trg_laporan_warga_diperbarui_pada
    BEFORE UPDATE ON laporan_warga
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS kendaraan (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    properti_id     UUID            NOT NULL REFERENCES properti(id) ON DELETE RESTRICT,
    warga_id        UUID            REFERENCES warga(id) ON DELETE SET NULL,
    nomor_polisi    VARCHAR(20)     NOT NULL,
    jenis_kendaraan VARCHAR(20)     NOT NULL,
    merek_tipe      VARCHAR(100),
    kode_rfid       VARCHAR(80),
    aktif           BOOLEAN         NOT NULL DEFAULT TRUE,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_kendaraan_nomor_polisi UNIQUE (nomor_polisi),
    CONSTRAINT ck_kendaraan_jenis CHECK (jenis_kendaraan IN ('MOTOR', 'MOBIL', 'LAINNYA'))
);

COMMENT ON TABLE kendaraan
    IS 'Data kendaraan warga dan akses RFID/portal perumahan per properti.';

DROP TRIGGER IF EXISTS trg_kendaraan_diperbarui_pada ON kendaraan;
CREATE TRIGGER trg_kendaraan_diperbarui_pada
    BEFORE UPDATE ON kendaraan
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS pengumuman (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id   UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    kode_pengumuman VARCHAR(40)     NOT NULL,
    tanggal         DATE            NOT NULL DEFAULT CURRENT_DATE,
    tipe            VARCHAR(20)     NOT NULL DEFAULT 'INFO',
    judul           VARCHAR(200)    NOT NULL,
    isi_pengumuman  TEXT            NOT NULL,
    tanggal_acara   TIMESTAMPTZ,
    disematkan      BOOLEAN         NOT NULL DEFAULT FALSE,
    dibuat_oleh     UUID            REFERENCES pengguna(id) ON DELETE SET NULL,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_pengumuman_org_kode UNIQUE (organisasi_id, kode_pengumuman),
    CONSTRAINT ck_pengumuman_tipe CHECK (tipe IN ('PENTING', 'INFO', 'DARURAT', 'ACARA'))
);

COMMENT ON TABLE pengumuman
    IS 'Papan informasi/pengumuman resmi organisasi untuk publik dan warga.';

DROP TRIGGER IF EXISTS trg_pengumuman_diperbarui_pada ON pengumuman;
CREATE TRIGGER trg_pengumuman_diperbarui_pada
    BEFORE UPDATE ON pengumuman
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

-- =============================================================================
-- BAGIAN F: PELENGKAP UI kas-rt-svelte (4 Tabel)
-- =============================================================================

CREATE TABLE IF NOT EXISTS aset (
    id                UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id     UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    kode_aset         VARCHAR(40)     NOT NULL,
    nama_barang       VARCHAR(150)    NOT NULL,
    kategori          VARCHAR(80)     NOT NULL,
    jumlah_total      INTEGER         NOT NULL DEFAULT 0,
    jumlah_tersedia   INTEGER         NOT NULL DEFAULT 0,
    kondisi_fisik     VARCHAR(30)     NOT NULL DEFAULT 'BAIK',
    keterangan_lokasi VARCHAR(200),
    dibuat_pada       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada   TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_aset_org_kode UNIQUE (organisasi_id, kode_aset),
    CONSTRAINT ck_aset_stok CHECK (jumlah_total >= 0 AND jumlah_tersedia >= 0 AND jumlah_tersedia <= jumlah_total),
    CONSTRAINT ck_aset_kondisi CHECK (kondisi_fisik IN ('BAIK', 'RUSAK_RINGAN', 'RUSAK_BERAT', 'HILANG'))
);

COMMENT ON TABLE aset
    IS 'Inventaris aset milik RT/RW (tenda, kursi, sound system) dengan validasi stok tersedia <= stok total.';

DROP TRIGGER IF EXISTS trg_aset_diperbarui_pada ON aset;
CREATE TRIGGER trg_aset_diperbarui_pada
    BEFORE UPDATE ON aset
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS peminjaman_aset (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id   UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    aset_id         UUID            NOT NULL REFERENCES aset(id) ON DELETE RESTRICT,
    warga_id        UUID            REFERENCES warga(id) ON DELETE SET NULL,
    kode_tiket      VARCHAR(40)     NOT NULL,
    tanggal_pinjam  DATE            NOT NULL DEFAULT CURRENT_DATE,
    tanggal_kembali DATE,
    nama_peminjam   VARCHAR(150)    NOT NULL,
    no_wa           VARCHAR(25)     NOT NULL,
    no_rumah        VARCHAR(30),
    jumlah_unit     INTEGER         NOT NULL,
    status          VARCHAR(20)     NOT NULL DEFAULT 'PENDING',
    disetujui_oleh  UUID            REFERENCES pengguna(id) ON DELETE SET NULL,
    catatan         TEXT,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_peminjaman_aset_org_tiket UNIQUE (organisasi_id, kode_tiket),
    CONSTRAINT ck_peminjaman_aset_jumlah CHECK (jumlah_unit > 0),
    CONSTRAINT ck_peminjaman_aset_tanggal CHECK (tanggal_kembali IS NULL OR tanggal_kembali >= tanggal_pinjam),
    CONSTRAINT ck_peminjaman_aset_status CHECK (status IN ('PENDING', 'DISETUJUI', 'DIPINJAM', 'DIKEMBALIKAN', 'DITOLAK'))
);

COMMENT ON TABLE peminjaman_aset
    IS 'Tiket peminjaman aset inventaris oleh warga; warga_id nullable untuk pengajuan publik.';

DROP TRIGGER IF EXISTS trg_peminjaman_aset_diperbarui_pada ON peminjaman_aset;
CREATE TRIGGER trg_peminjaman_aset_diperbarui_pada
    BEFORE UPDATE ON peminjaman_aset
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS umkm (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id   UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    warga_id        UUID            REFERENCES warga(id) ON DELETE SET NULL,
    kode_umkm       VARCHAR(40)     NOT NULL,
    nama_pemilik    VARCHAR(150)    NOT NULL,
    nama_usaha      VARCHAR(150)    NOT NULL,
    kategori_usaha  VARCHAR(100)    NOT NULL,
    deskripsi       TEXT,
    no_hp           VARCHAR(25),
    alamat_lokasi   VARCHAR(200),
    status          VARCHAR(20)     NOT NULL DEFAULT 'AKTIF',
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_umkm_org_kode UNIQUE (organisasi_id, kode_umkm),
    CONSTRAINT ck_umkm_status CHECK (status IN ('AKTIF', 'NONAKTIF'))
);

COMMENT ON TABLE umkm
    IS 'Direktori usaha mikro/kecil/menengah milik warga di lingkungan RT/RW.';

DROP TRIGGER IF EXISTS trg_umkm_diperbarui_pada ON umkm;
CREATE TRIGGER trg_umkm_diperbarui_pada
    BEFORE UPDATE ON umkm
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();

CREATE TABLE IF NOT EXISTS agenda_kegiatan (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organisasi_id   UUID            NOT NULL REFERENCES organisasi(id) ON DELETE RESTRICT,
    kode_agenda     VARCHAR(40)     NOT NULL,
    judul_kegiatan  VARCHAR(200)    NOT NULL,
    kategori        VARCHAR(40)     NOT NULL DEFAULT 'LAINNYA',
    waktu_mulai     TIMESTAMPTZ,
    waktu_selesai   TIMESTAMPTZ,
    label_jadwal    VARCHAR(120),
    lokasi          VARCHAR(200),
    deskripsi       TEXT,
    status          VARCHAR(20)     NOT NULL DEFAULT 'TERJADWAL',
    dibuat_oleh     UUID            REFERENCES pengguna(id) ON DELETE SET NULL,
    dibuat_pada     TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    diperbarui_pada TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_agenda_kegiatan_org_kode UNIQUE (organisasi_id, kode_agenda),
    CONSTRAINT ck_agenda_kegiatan_kategori CHECK (kategori IN ('GORO', 'RAPAT', 'SOSIAL', 'KEAGAMAAN', 'OLAHRAGA', 'LAINNYA')),
    CONSTRAINT ck_agenda_kegiatan_status CHECK (status IN ('AKAN_DATANG', 'TERJADWAL', 'BERLANGSUNG', 'SELESAI', 'DIBATALKAN')),
    CONSTRAINT ck_agenda_kegiatan_waktu CHECK (waktu_selesai IS NULL OR waktu_mulai IS NULL OR waktu_selesai >= waktu_mulai)
);

COMMENT ON TABLE agenda_kegiatan
    IS 'Jadwal kegiatan lingkungan (kerja bakti, rapat pengurus, kegiatan sosial).';

DROP TRIGGER IF EXISTS trg_agenda_kegiatan_diperbarui_pada ON agenda_kegiatan;
CREATE TRIGGER trg_agenda_kegiatan_diperbarui_pada
    BEFORE UPDATE ON agenda_kegiatan
    FOR EACH ROW EXECUTE FUNCTION fn_set_diperbarui_pada();
