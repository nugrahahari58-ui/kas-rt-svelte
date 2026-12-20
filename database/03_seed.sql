-- =============================================================================
-- kas-rt-svelte — Seed Data Awal PostgreSQL 14+ (100% Idempotent)
-- File: database/03_seed.sql
-- Prasyarat: database/01_schema.sql dan database/02_views_and_indexes.sql
--            sudah dijalankan.
-- Catatan: Menggunakan UUID deterministik + ON CONFLICT DO NOTHING sehingga
--          aman dijalankan berulang kali tanpa duplikasi data.
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. ORGANISASI (Hierarki RW 02 -> RT 01 / RW 02)
-- =============================================================================

INSERT INTO organisasi (id, induk_id, kode, jenis, nama, alamat, pengaturan, aktif)
VALUES
    (
        '10000000-0000-4000-8000-000000000001'::uuid,
        NULL,
        'RW-02',
        'RW',
        'RW 02',
        'Perumahan Harmoni Indah, Kel. Sukamaju',
        '{"level":"RW"}'::jsonb,
        TRUE
    ),
    (
        '10000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000001'::uuid,
        'RT-01-RW-02',
        'RT',
        'RT 01 / RW 02',
        'Blok A–C Perumahan Harmoni Indah, Kel. Sukamaju',
        '{
            "rt_name": "RT 01 / RW 02",
            "rt_sub": "Kebersamaan Membangun Lingkungan",
            "hero_title": "Bersama Warga, Membangun Lingkungan yang Nyaman dan Harmonis",
            "hero_subtitle": "Platform digital untuk memudahkan komunikasi, informasi, dan pelayanan di lingkungan rukun tetangga dan rukun warga.",
            "nominal_iuran": 50000,
            "kategori_pemasukan": ["Iuran Bulanan", "Sumbangan", "Lain-lain"],
            "kategori_pengeluaran": ["Kebersihan", "Keamanan", "Sosial", "Operasional", "Lain-lain"],
            "kategori_aset": ["Peralatan", "Perlengkapan Acara", "Alat Kebersihan", "Lain-lain"],
            "kategori_surat": ["Pembuatan KTP", "Pembuatan KK", "Surat Keterangan Domisili", "Surat Keterangan Usaha", "Lainnya"]
        }'::jsonb,
        TRUE
    )
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- 2. PROPERTI, KARTU KELUARGA & PENGHUNI PROPERTI
-- =============================================================================

INSERT INTO properti (id, organisasi_id, blok, nomor_rumah, jenis_properti, status_hunian, aktif)
VALUES
    (
        '20000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'A', 'A-01', 'RUMAH_TINGGAL', 'DIHUNI_PEMILIK', TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'B', 'B-05', 'RUMAH_TINGGAL', 'DIHUNI_PEMILIK', TRUE
    ),
    (
        '20000000-0000-4000-8000-000000000003'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'C', 'C-12', 'RUMAH_TINGGAL', 'DISEWAKAN', TRUE
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO kartu_keluarga (id, organisasi_id, nomor_kk, status_kependudukan, aktif)
VALUES
    (
        '21000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '3271011234560001', 'WARGA_TETAP', TRUE
    ),
    (
        '21000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '3271011234560002', 'WARGA_TETAP', TRUE
    ),
    (
        '21000000-0000-4000-8000-000000000003'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '3271011234560003', 'DOMISILI', TRUE
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO penghuni_properti (id, properti_id, kartu_keluarga_id, jenis_hubungan, tanggal_mulai, aktif)
VALUES
    (
        '22000000-0000-4000-8000-000000000001'::uuid,
        '20000000-0000-4000-8000-000000000001'::uuid,
        '21000000-0000-4000-8000-000000000001'::uuid,
        'PEMILIK', DATE '2020-01-01', TRUE
    ),
    (
        '22000000-0000-4000-8000-000000000002'::uuid,
        '20000000-0000-4000-8000-000000000002'::uuid,
        '21000000-0000-4000-8000-000000000002'::uuid,
        'PEMILIK', DATE '2019-06-01', TRUE
    ),
    (
        '22000000-0000-4000-8000-000000000003'::uuid,
        '20000000-0000-4000-8000-000000000003'::uuid,
        '21000000-0000-4000-8000-000000000003'::uuid,
        'PENYEWA', DATE '2025-01-01', TRUE
    )
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- 3. PENGGUNA, WARGA, JABATAN & PENGURUS ORGANISASI
-- =============================================================================
-- PERINGATAN KEAMANAN:
-- Nilai kata_sandi_hash di bawah HANYA PLACEHOLDER untuk development/seeding.
-- WAJIB diganti dengan hash bcrypt/Argon2 asli melalui layanan backend
-- sebelum deployment ke staging/production! JANGAN simpan plaintext password.

INSERT INTO pengguna (id, username, nama_lengkap, email, nomor_hp, kata_sandi_hash, peran_sistem, aktif)
VALUES
    (
        '30000000-0000-4000-8000-000000000001'::uuid,
        'admin',
        'Super Admin',
        'admin@rt01rw02.local',
        '081234567890',
        '$2b$12$CHANGE_ME_BEFORE_PRODUCTION_HASH_PLACEHOLDER_ADMIN00000000',
        'ADMIN',
        TRUE
    ),
    (
        '30000000-0000-4000-8000-000000000002'::uuid,
        'staff',
        'Staff Administrasi RT',
        'staff@rt01rw02.local',
        '089876543210',
        '$2b$12$CHANGE_ME_BEFORE_PRODUCTION_HASH_PLACEHOLDER_STAFF00000000',
        'STAFF',
        TRUE
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO warga (
    id, organisasi_id, kartu_keluarga_id, pengguna_id, kode_warga, nik,
    nama_lengkap, jenis_kelamin, tanggal_lahir, hubungan_keluarga,
    nomor_hp, agama, status_perkawinan, status_tinggal, status_warga
)
VALUES
    (
        '31000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '21000000-0000-4000-8000-000000000001'::uuid,
        '30000000-0000-4000-8000-000000000001'::uuid,
        'W-001', '3271012345670001',
        'Budi Santoso', 'LAKI_LAKI', DATE '1990-05-15', 'KEPALA_KELUARGA',
        '081234567890', 'Islam', 'MENIKAH', 'TETAP', 'AKTIF'
    ),
    (
        '31000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '21000000-0000-4000-8000-000000000001'::uuid,
        '30000000-0000-4000-8000-000000000002'::uuid,
        'W-002', '3271012345670002',
        'Siti Aminah', 'PEREMPUAN', DATE '1995-10-20', 'ANGGOTA_KELUARGA',
        '089876543210', 'Islam', 'MENIKAH', 'TETAP', 'AKTIF'
    ),
    (
        '31000000-0000-4000-8000-000000000003'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '21000000-0000-4000-8000-000000000002'::uuid,
        NULL,
        'W-003', '3271012345670003',
        'Joko Widodo', 'LAKI_LAKI', DATE '1965-06-21', 'KEPALA_KELUARGA',
        '08111222333', 'Islam', 'MENIKAH', 'TETAP', 'AKTIF'
    ),
    (
        '31000000-0000-4000-8000-000000000004'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '21000000-0000-4000-8000-000000000003'::uuid,
        NULL,
        'W-004', '3271012345670004',
        'Dewi Lestari', 'PEREMPUAN', DATE '1988-12-05', 'KEPALA_KELUARGA',
        '085711122233', 'Kristen', 'MENIKAH', 'KONTRAK', 'AKTIF'
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO jabatan (id, organisasi_id, nama_jabatan, hak_akses, aktif)
VALUES
    (
        '32000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'Ketua RT',
        '{"keuangan": true, "surat": true, "warga": true, "pengaturan": true}'::jsonb,
        TRUE
    ),
    (
        '32000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'Bendahara',
        '{"keuangan": true, "surat": false, "warga": true, "pengaturan": false}'::jsonb,
        TRUE
    ),
    (
        '32000000-0000-4000-8000-000000000003'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'Sekretaris',
        '{"keuangan": false, "surat": true, "warga": true, "pengaturan": false}'::jsonb,
        TRUE
    ),
    (
        '32000000-0000-4000-8000-000000000004'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'Staff Administrasi',
        '{"keuangan": true, "surat": true, "warga": true, "pengaturan": false}'::jsonb,
        TRUE
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO pengurus_organisasi (id, organisasi_id, warga_id, jabatan_id, mulai_menjabat, selesai_menjabat, aktif)
VALUES
    (
        '33000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '31000000-0000-4000-8000-000000000001'::uuid,
        '32000000-0000-4000-8000-000000000001'::uuid,
        DATE '2026-01-01', DATE '2028-12-31', TRUE
    ),
    (
        '33000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '31000000-0000-4000-8000-000000000002'::uuid,
        '32000000-0000-4000-8000-000000000004'::uuid,
        DATE '2026-01-01', DATE '2028-12-31', TRUE
    )
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- 4. AKUN KAS, JENIS IURAN & BUKU KAS (Termasuk SALDO_AWAL, Iuran & Kas Keluar)
-- =============================================================================

INSERT INTO akun_kas (id, organisasi_id, kode_akun, nama_akun, jenis_akun, nomor_rekening, saldo_awal, aktif)
VALUES
    (
        '40000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'KAS-TUNAI', 'Kas Tunai RT', 'TUNAI', NULL, 1500000.00, TRUE
    ),
    (
        '40000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'KAS-BANK', 'Rekening Bank RT', 'BANK', '1234-5678-9012', 0.00, TRUE
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO jenis_iuran (id, organisasi_id, nama_iuran, frekuensi, nominal_standar, target_tagihan, aktif)
VALUES
    (
        '41000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'Iuran Bulanan', 'BULANAN', 50000.00, 'KARTU_KELUARGA', TRUE
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO buku_kas (
    id, organisasi_id, akun_kas_id, tagihan_id, warga_id,
    kode_transaksi, kode_transfer, jenis_transaksi, kategori, nama_pembayar,
    bulan_periode, tahun_periode, nominal, tanggal_transaksi, keterangan, dicatat_oleh
)
VALUES
    -- Skenario A: Saldo Awal hasil estafet periode sebelumnya (terpisah dari PEMASUKAN)
    (
        '42000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '40000000-0000-4000-8000-000000000001'::uuid,
        NULL, NULL,
        'TX-SA-001', NULL, 'SALDO_AWAL', 'Saldo Awal Periode', 'Pengurus Periode Sebelumnya',
        1, 2026, 1500000.00, DATE '2026-01-01',
        'Sisa kas tunai hasil serah terima kepengurusan periode sebelumnya.',
        '30000000-0000-4000-8000-000000000001'::uuid
    ),
    -- Pemasukan Iuran & Sumbangan (mirror defaultData.iuran)
    (
        '42000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '40000000-0000-4000-8000-000000000001'::uuid,
        NULL, '31000000-0000-4000-8000-000000000001'::uuid,
        'TX-I-001', NULL, 'PEMASUKAN', 'Iuran Bulanan', 'Budi Santoso',
        1, 2026, 50000.00, DATE '2026-01-05',
        'Pembayaran Iuran Bulanan Januari 2026 - Budi Santoso (A-01)',
        '30000000-0000-4000-8000-000000000001'::uuid
    ),
    (
        '42000000-0000-4000-8000-000000000003'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '40000000-0000-4000-8000-000000000001'::uuid,
        NULL, '31000000-0000-4000-8000-000000000003'::uuid,
        'TX-I-002', NULL, 'PEMASUKAN', 'Iuran Bulanan', 'Joko Widodo',
        1, 2026, 50000.00, DATE '2026-01-06',
        'Pembayaran Iuran Bulanan Januari 2026 - Joko Widodo (B-05)',
        '30000000-0000-4000-8000-000000000001'::uuid
    ),
    (
        '42000000-0000-4000-8000-000000000004'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '40000000-0000-4000-8000-000000000001'::uuid,
        NULL, '31000000-0000-4000-8000-000000000001'::uuid,
        'TX-I-003', NULL, 'PEMASUKAN', 'Iuran Bulanan', 'Budi Santoso',
        2, 2026, 50000.00, DATE '2026-02-05',
        'Pembayaran Iuran Bulanan Februari 2026 - Budi Santoso (A-01)',
        '30000000-0000-4000-8000-000000000001'::uuid
    ),
    (
        '42000000-0000-4000-8000-000000000005'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '40000000-0000-4000-8000-000000000001'::uuid,
        NULL, NULL,
        'TX-I-004', NULL, 'PEMASUKAN', 'Sumbangan', 'Donatur Blok A',
        2, 2026, 250000.00, DATE '2026-02-10',
        'Sumbangan eksternal untuk kas lingkungan (EXTERNAL)',
        '30000000-0000-4000-8000-000000000001'::uuid
    ),
    -- Pengeluaran Kas (mirror defaultData.kasKeluar)
    (
        '42000000-0000-4000-8000-000000000006'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '40000000-0000-4000-8000-000000000001'::uuid,
        NULL, NULL,
        'TX-K-001', NULL, 'PENGELUARAN', 'Operasional', NULL,
        1, 2026, 150000.00, DATE '2026-01-15',
        'Pembelian Lampu Jalan Gang 3',
        '30000000-0000-4000-8000-000000000001'::uuid
    ),
    (
        '42000000-0000-4000-8000-000000000007'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '40000000-0000-4000-8000-000000000001'::uuid,
        NULL, NULL,
        'TX-K-002', NULL, 'PENGELUARAN', 'Kebersihan', NULL,
        1, 2026, 100000.00, DATE '2026-01-20',
        'Konsumsi Kerja Bakti Bulanan',
        '30000000-0000-4000-8000-000000000001'::uuid
    )
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- 5. TEMPLATE SURAT, PENGAJUAN SURAT, LAPORAN WARGA & PENGUMUMAN
-- =============================================================================

INSERT INTO template_surat (id, organisasi_id, kode_surat, nama_surat, isi_template, kolom_isian, aktif)
VALUES
    (
        '50000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'SP-KTP', 'Pembuatan KTP',
        'Surat Pengantar RT 01 / RW 02 untuk keperluan pembuatan/perpanjangan KTP atas nama {{nama_pemohon}}.',
        '["nama_pemohon", "nik_no_rumah", "keperluan"]'::jsonb, TRUE
    ),
    (
        '50000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'SP-KK', 'Pembuatan KK',
        'Surat Pengantar RT 01 / RW 02 untuk keperluan pembuatan/perubahan Kartu Keluarga atas nama {{nama_pemohon}}.',
        '["nama_pemohon", "nik_no_rumah", "keperluan"]'::jsonb, TRUE
    ),
    (
        '50000000-0000-4000-8000-000000000003'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'SKD', 'Surat Keterangan Domisili',
        'Surat Keterangan Domisili yang menerangkan bahwa {{nama_pemohon}} berdomisili di lingkungan RT 01 / RW 02.',
        '["nama_pemohon", "nik_no_rumah", "keperluan"]'::jsonb, TRUE
    ),
    (
        '50000000-0000-4000-8000-000000000004'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'SKU', 'Surat Keterangan Usaha',
        'Surat Keterangan Usaha yang menerangkan bahwa {{nama_pemohon}} memiliki usaha aktif di lingkungan RT 01 / RW 02.',
        '["nama_pemohon", "nik_no_rumah", "nama_usaha", "keperluan"]'::jsonb, TRUE
    ),
    (
        '50000000-0000-4000-8000-000000000005'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'SP-LAIN', 'Lainnya',
        'Surat Pengantar/Keterangan RT 01 / RW 02 untuk keperluan {{keperluan}} atas nama {{nama_pemohon}}.',
        '["nama_pemohon", "nik_no_rumah", "keperluan"]'::jsonb, TRUE
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO pengajuan_surat (
    id, organisasi_id, warga_id, template_surat_id, kode_tiket, tanggal_pengajuan,
    jenis_layanan, nama_pemohon, no_wa, nik_no_rumah, nomor_surat, keperluan, status, disetujui_oleh
)
VALUES
    (
        '51000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '31000000-0000-4000-8000-000000000001'::uuid,
        '50000000-0000-4000-8000-000000000001'::uuid,
        'SRT-001', DATE '2026-06-01',
        'Pembuatan KTP', 'Budi Santoso', '081234567890', '3271012345670001 / A-01',
        '001/RT01/VI/2026', 'Pengantar pembuatan KTP baru', 'SELESAI',
        '30000000-0000-4000-8000-000000000001'::uuid
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO laporan_warga (
    id, organisasi_id, pelapor_id, kode_tiket, tanggal_laporan,
    kategori, nama_pelapor, no_wa, lokasi_kejadian, judul, deskripsi, status
)
VALUES
    (
        '52000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '31000000-0000-4000-8000-000000000004'::uuid,
        'ADN-001', DATE '2026-06-03',
        'Laporan Kebersihan', 'Dewi Lestari', '085711122233', 'Taman Blok B',
        'Lampu Taman Blok B Mati',
        'Lampu taman mati sejak kemarin malam.',
        'PENDING'
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO pengumuman (
    id, organisasi_id, kode_pengumuman, tanggal, tipe, judul, isi_pengumuman, disematkan, dibuat_oleh
)
VALUES
    (
        '53000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'PGM-001', DATE '2026-05-20', 'PENTING',
        'Jadwal Pengangkutan Sampah Baru',
        'Mulai bulan depan pengangkutan sampah dilakukan setiap hari Selasa dan Jumat pagi.',
        TRUE,
        '30000000-0000-4000-8000-000000000001'::uuid
    )
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- 6. ASET, PEMINJAMAN ASET, UMKM & AGENDA KEGIATAN
-- =============================================================================

INSERT INTO aset (
    id, organisasi_id, kode_aset, nama_barang, kategori,
    jumlah_total, jumlah_tersedia, kondisi_fisik, keterangan_lokasi
)
VALUES
    (
        '60000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'AST-001', 'Tenda RT', 'Perlengkapan Acara', 3, 2, 'BAIK', 'Gudang Balai Warga'
    ),
    (
        '60000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'AST-002', 'Kursi Plastik', 'Perlengkapan Acara', 150, 120, 'BAIK', 'Balai Warga'
    ),
    (
        '60000000-0000-4000-8000-000000000003'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'AST-003', 'Sound System', 'Peralatan', 2, 1, 'BAIK', 'Pos Ronda'
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO peminjaman_aset (
    id, organisasi_id, aset_id, warga_id, kode_tiket, tanggal_pinjam,
    nama_peminjam, no_wa, no_rumah, jumlah_unit, status, disetujui_oleh
)
VALUES
    (
        '61000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '60000000-0000-4000-8000-000000000002'::uuid,
        '31000000-0000-4000-8000-000000000003'::uuid,
        'PJM-001', DATE '2026-06-02',
        'Joko Widodo', '08111222333', 'B-05', 30, 'DISETUJUI',
        '30000000-0000-4000-8000-000000000001'::uuid
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO umkm (
    id, organisasi_id, warga_id, kode_umkm, nama_pemilik, nama_usaha,
    kategori_usaha, deskripsi, no_hp, alamat_lokasi, status
)
VALUES
    (
        '62000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '31000000-0000-4000-8000-000000000001'::uuid,
        'UMKM-001', 'Budi Santoso', 'Katering Berkah Jaya',
        'Kuliner / Makanan & Minuman',
        'Menerima pesanan nasi kotak dan aneka kue basah.',
        '081234567890', 'Blok A-01', 'AKTIF'
    ),
    (
        '62000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        '31000000-0000-4000-8000-000000000004'::uuid,
        'UMKM-002', 'Dewi Lestari', 'Dewi Laundry & Dry Clean',
        'Jasa / Service',
        'Cuci bersih, wangi, kilat 1 hari selesai.',
        '085711122233', 'Blok C-12', 'AKTIF'
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO agenda_kegiatan (
    id, organisasi_id, kode_agenda, judul_kegiatan, kategori,
    waktu_mulai, label_jadwal, lokasi, status, dibuat_oleh
)
VALUES
    (
        '63000000-0000-4000-8000-000000000001'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'AGD-001', 'Kerja Bakti Lingkungan', 'GORO',
        TIMESTAMPTZ '2026-05-25 07:00:00+07', '25 Mei 2026 (07.00 WIB)',
        'Lapangan RT', 'AKAN_DATANG',
        '30000000-0000-4000-8000-000000000001'::uuid
    ),
    (
        '63000000-0000-4000-8000-000000000002'::uuid,
        '10000000-0000-4000-8000-000000000002'::uuid,
        'AGD-002', 'Rapat Pengurus RT', 'RAPAT',
        TIMESTAMPTZ '2026-05-28 19:30:00+07', '28 Mei 2026 (19.30 WIB)',
        'Rumah Ketua RT', 'TERJADWAL',
        '30000000-0000-4000-8000-000000000001'::uuid
    )
ON CONFLICT (id) DO NOTHING;

COMMIT;
