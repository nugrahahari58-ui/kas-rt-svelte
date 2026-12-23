# Database PostgreSQL (DB-First) — `kas-rt-svelte`

Folder ini berisi skrip SQL **DB-First** untuk PostgreSQL 14+ (kompatibel dengan PostgreSQL lokal Windows, Docker, Supabase, dan Neon). Semua skrip bersifat **idempotent** sehingga aman dijalankan ulang tanpa duplikasi data.

---

## 1. Urutan Eksekusi Skrip

Jalankan skrip secara berurutan pada database `db_perumahan`:

1. `01_schema.sql` — Membuat **22 tabel** (UUID PK via `gen_random_uuid()`), `CHECK`/`UNIQUE`/`FOREIGN KEY` constraints, fungsi `fn_set_diperbarui_pada()`, dan 22 trigger audit timestamp.
2. `02_views_and_indexes.sql` — Membuat **53 indeks** (FK, komposit, partial unique, GIN JSONB) dan **2 analytical views** (`v_ringkasan_kas_organisasi`, `v_ceklist_iuran_tahunan`).
3. `03_seed.sql` — Mengisi data awal contoh (hierarki `RW 02 -> RT 01 / RW 02`, warga, kas, aset, UMKM, surat, pengaduan, agenda, pengumuman) yang 100% selaras dengan data demo di `src/lib/store.svelte.js`.
4. `04_tarif_iuran.sql` — Menambahkan tabel master **`tarif_iuran`** (`berlaku_mulai` / `from_date` – `berlaku_sampai` / `to_date`), kolom `tagihan.tarif_iuran_id`, trigger anti-bentrok tanggal (`fn_cek_overlap_tarif_iuran`), fungsi lookup tarif (`fn_get_nominal_iuran`), fungsi atomik ceklist bayar (`fn_ceklist_bayar_iuran`), 3 indeks tambahan, dan seed tarif 2025–2026.
5. `05_warga_nullable_nik.sql` — Menjadikan `warga.nik` opsional (`NULL`), menormalisasi placeholder `nik`/`nomor_hp` menjadi `NULL`, mengganti `uq_warga_org_nik` dengan partial unique index `uq_warga_org_nik_notnull` (`WHERE nik IS NOT NULL`), serta menambahkan check constraint `ck_warga_nik_not_blank`.
6. `06_import_warga_excel.sql` — *(Opsional/Historis)* Mengimpor 46 data awal warga dari Excel ke tabel `properti`, `kartu_keluarga`, `penghuni_properti`, dan `warga` secara idempotent.
7. `07_kategori_iuran_dan_rekap_55_warga.sql` — *(Gitignored / Historis)* Menambahkan kolom `warga.kategori_iuran` (`AKTIF`, `PENGURUS`, `TIDAK_MAMPU`, `KOSONG`) dan `warga.keterangan_iuran`, indeks `idx_warga_org_kategori_iuran`, memperbarui view `v_ceklist_iuran_tahunan`, serta menyinkronkan rekap awal 55 rumah.
8. `08_evolusi_properti_dan_hunian.sql` — *(Tracked di Git, bebas PII)* Menambahkan kolom nullable `buku_kas.properti_id` (FK → `properti.id`), indeks komposit `idx_buku_kas_org_properti_iuran` & `idx_penghuni_properti_properti_aktif`, backfill `buku_kas.properti_id`, memperbarui `fn_ceklist_bayar_iuran()` & `v_ceklist_iuran_tahunan` (basis properti untuk rumah kontrakan yang berganti penyewa), serta menambahkan view `v_ringkasan_properti_hunian`.
9. `09_sinkronisasi_rekap_penduduk_excel.sql` — *(Gitignored — PII lokal)* Menyinkronkan Rekap Data Jumlah Penduduk RT 09 / RW 10 terbaru (47 KK aktif / 146 jiwa, 7 rumah kosong tanpa warga dummy, 1 FASUM Masjid Al Kautsar; total 55 properti aktif) secara idempotent & FK-safe dengan pengarsipan otomatis (`status_warga = 'PINDAH'`) bagi warga non-kanonis yang memiliki riwayat transaksi `buku_kas`.

### A. Via DBeaver (Paling Mudah)
1. Pastikan koneksi PostgreSQL ke database `db_perumahan` sudah aktif.
2. Buka **SQL Editor** (`Ctrl + ]`).
3. Buka file `01_schema.sql` -> klik **Execute SQL Script** (`Alt + X`).
4. Ulangi untuk `02_views_and_indexes.sql`, `03_seed.sql`, `04_tarif_iuran.sql`, `05_warga_nullable_nik.sql`, `08_evolusi_properti_dan_hunian.sql`, lalu `09_sinkronisasi_rekap_penduduk_excel.sql` (lokal).
5. Refresh panel **Tables** & **Views** untuk melihat 23 tabel + 3 views beserta deskripsi tabelnya.

### B. Via PowerShell (`psql.exe` Portabel di `C:\pgsql\bin`)
```powershell
$env:PGPASSWORD = "password_anda"
C:\pgsql\bin\psql.exe -U postgres -d db_perumahan -v ON_ERROR_STOP=1 -f .\database\01_schema.sql
C:\pgsql\bin\psql.exe -U postgres -d db_perumahan -v ON_ERROR_STOP=1 -f .\database\02_views_and_indexes.sql
C:\pgsql\bin\psql.exe -U postgres -d db_perumahan -v ON_ERROR_STOP=1 -f .\database\03_seed.sql
C:\pgsql\bin\psql.exe -U postgres -d db_perumahan -v ON_ERROR_STOP=1 -f .\database\04_tarif_iuran.sql
C:\pgsql\bin\psql.exe -U postgres -d db_perumahan -v ON_ERROR_STOP=1 -f .\database\05_warga_nullable_nik.sql
C:\pgsql\bin\psql.exe -U postgres -d db_perumahan -v ON_ERROR_STOP=1 -f .\database\06_import_warga_excel.sql
C:\pgsql\bin\psql.exe -U postgres -d db_perumahan -v ON_ERROR_STOP=1 -f .\database\07_kategori_iuran_dan_rekap_55_warga.sql
C:\pgsql\bin\psql.exe -U postgres -d db_perumahan -v ON_ERROR_STOP=1 -f .\database\08_evolusi_properti_dan_hunian.sql
C:\pgsql\bin\psql.exe -U postgres -d db_perumahan -v ON_ERROR_STOP=1 -f .\database\09_sinkronisasi_rekap_penduduk_excel.sql
```

> **Catatan Keamanan Seed:** Akun demo `admin` dan `staff` pada `03_seed.sql` menggunakan **placeholder hash bcrypt** (bukan password plaintext). Saat Backend API diaktifkan nanti, pastikan hash diganti menggunakan hashing bcrypt/Argon2 asli sebelum dipakai di produksi.

---

## 2. Struktur 23 Tabel & 3 Views

| Modul | Tabel | Fungsi Utama |
| :--- | :--- | :--- |
| **A. Hierarki Wilayah** | `organisasi` | Struktur Perumahan / RW / RT + konfigurasi (`pengaturan JSONB`: nama RT, hero, nominal iuran, daftar kategori) |
| **B. Fisik & Hunian** | `properti`, `kartu_keluarga`, `penghuni_properti` | Data rumah/kavling/ruko, KK, serta histori pemilik/penyewa per hunian |
| **C. Kependudukan & Auth** | `pengguna`, `warga`, `jabatan`, `pengurus_organisasi` | Data kependudukan, akun login, hak akses jabatan, dan periode kepengurusan |
| **D. Keuangan & Tutup Buku** | `akun_kas`, `jenis_iuran`, `tarif_iuran`, `tagihan`, `buku_kas`, `serah_terima_periode` | Kas tunai/bank, master tarif berbasis rentang tanggal (`berlaku_mulai`–`berlaku_sampai`), transaksi `SALDO_AWAL` / `PEMASUKAN` / `PENGELUARAN` / `TRANSFER`, dan serah terima periode |
| **E. Administrasi & Publikasi** | `template_surat`, `pengajuan_surat`, `laporan_warga`, `kendaraan`, `pengumuman` | Layanan surat, pengaduan warga (mendukung submit publik tanpa login), data kendaraan, dan pengumuman |
| **F. Pelengkap UI `kas-rt-svelte`** | `aset`, `peminjaman_aset`, `umkm`, `agenda_kegiatan` | Inventaris aset & peminjaman, direktori UMKM warga, dan jadwal kegiatan RT |

### Analytical Views
- **`v_ringkasan_kas_organisasi`**: Menghitung `saldo_awal`, `total_pemasukan`, `total_pengeluaran`, `net_transfer`, dan `saldo_berjalan` per akun kas. Transaksi `SALDO_AWAL` dipisahkan dari `PEMASUKAN` agar tidak mencampur laporan pendapatan bulan berjalan.
- **`v_ceklist_iuran_tahunan`**: Menyediakan matriks status lunas 12 bulan (`jan`–`des`) per warga aktif wajib iuran (`kategori_iuran = 'AKTIF'`) dan tahun untuk halaman Ceklist Iuran, mencocokkan pembayaran berdasarkan `buku_kas.properti_id` (dengan fallback `warga_id`) agar riwayat lunas rumah tetap utuh saat penyewa berganti.
- **`v_ringkasan_properti_hunian`**: Daftar master seluruh properti aktif (termasuk `RUMAH_TINGGAL` kosong dan `FASUM`) beserta penghuni aktif, kepala keluarga, metadata demografi JSONB, dan jumlah total riwayat penghuni (`jumlah_riwayat_penghuni`).

---

## 3. Pemetaan Halaman UI `kas-rt-svelte` ke Tabel Database

| Halaman UI | Tabel / View Utama | Akses |
| :--- | :--- | :--- |
| `LandingPage.svelte` | `organisasi`, `v_ringkasan_kas_organisasi`, `agenda_kegiatan`, `pengumuman`, `umkm` (GET); `pengajuan_surat`, `laporan_warga` (POST publik) | Publik |
| `LoginModal.svelte` | `pengguna`, `pengurus_organisasi`, `jabatan` | Publik (Auth) |
| `Dashboard.svelte` | `v_ringkasan_kas_organisasi`, `warga`, `buku_kas`, `pengajuan_surat`, `laporan_warga` | Admin / Staff |
| `WargaPage.svelte` | `warga`, `kartu_keluarga`, `properti`, `penghuni_properti` | Admin / Staff |
| `ArusKasPage.svelte` | `buku_kas`, `akun_kas`, `v_ringkasan_kas_organisasi`, `serah_terima_periode` | Admin / Staff |
| `CeklistIuranPage.svelte` | `v_ceklist_iuran_tahunan`, `tarif_iuran`, `fn_ceklist_bayar_iuran()`, `buku_kas`, `tagihan`, `jenis_iuran` | Admin / Staff |
| `AsetPage.svelte` | `aset`, `peminjaman_aset` | Admin / Staff |
| `LayananWargaPage.svelte` | `pengajuan_surat`, `template_surat`, `laporan_warga` | Admin / Staff |
| `UmkmPage.svelte` | `umkm` | Admin / Staff |
| `SettingsPage.svelte` | `organisasi` (`pengaturan JSONB`) | Admin |

---

## 4. Rekomendasi Arsitektur Backend API (Tahap Berikutnya)

Skema PostgreSQL ini **100% netral terhadap bahasa backend** dan kompatibel penuh dengan source code Svelte 5 + Vite saat ini tanpa perlu mengubah struktur frontend:

- **Opsi Rekomendasi (Hemat RAM VPS & Terstruktur):** **ASP.NET Core (.NET) Minimal API / Vertical Slice** di folder terpisah `backend/` (menggunakan Npgsql / Dapper atau EF Core DB-first ke PostgreSQL).
- **Alternatif Full-JS/TS:** **Node.js (Hono / Express)** di folder `backend/` menggunakan driver `pg` / `postgres.js`.
- **Integrasi Frontend:** Cukup memperbarui `src/lib/api.js` untuk memanggil REST endpoint `/api/...` (dengan proxy Vite saat development) dan mengganti penyimpanan `localStorage` di `src/lib/store.svelte.js` secara bertahap per halaman.
