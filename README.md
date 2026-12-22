# Sistem Informasi & Keuangan RT/RW (`kas-rt-svelte`)

Aplikasi **Sistem Informasi & Keuangan RT/RW (KAS RT)** berbasis **SvelteKit 2 + Svelte 5 (`@sveltejs/adapter-vercel`)**, **Node.js Express REST API**, dan **PostgreSQL (DB-First)** dengan antarmuka **Hybrid Able Pro + Notus** (Light/Dark Mode, Theme Customizer 5 warna aksen, `Ctrl + K` Quick Search, grafik arus kas SVG, Toast & Confirm Dialog, **Master Tarif Iuran** berbasis rentang tanggal, serta **Kontrol Privasi & Visibilitas Keuangan khusus Super Admin** via `PATCH /api/settings/visibilitas-keuangan`).

---

## Arsitektur
- **Database (`database/`):** PostgreSQL 14+ DB-First (23 tabel, 2 analytical views, fungsi `fn_get_nominal_iuran()` & `fn_ceklist_bayar_iuran()`). Lihat detail di [database/README.md](database/README.md).
- **Backend REST API (`backend/`):** Node.js ESM + Express + `pg` (`node-postgres` parameterized SQL) + JWT Auth (`bcryptjs`). Mendukung eksekusi lokal (`app.listen`) maupun serverless Vercel Services (`export default app`).
- **Frontend (`src/`):** **SvelteKit 2 + Svelte 5** (ESM JS, file-based routing di `src/routes/`, `@sveltejs/adapter-vercel`) dengan dev proxy `/api` ke `http://localhost:3001` serta dukungan env opsional `PUBLIC_API_BASE_URL` untuk produksi — 100% live dari PostgreSQL tanpa data statis/`localStorage` bisnis.
  - Route publik: `/` (Landing Page + Portal Layanan Warga, SSR-safe).
  - Route panel pengurus (`(admin)/`, CSR + auth guard): `/dashboard`, `/warga`, `/arus-kas`, `/ceklist-iuran`, `/aset`, `/layanan-warga`, `/umkm`, `/settings`.

---

## Cara Menjalankan (Fullstack + PostgreSQL)

### 1. Siapkan Database PostgreSQL (`db_perumahan`)
Jalankan 4 skrip SQL secara berurutan di DBeaver atau `psql` (lihat panduan lengkap di [database/README.md](database/README.md)):
1. `database/01_schema.sql`
2. `database/02_views_and_indexes.sql`
3. `database/03_seed.sql`
4. `database/04_tarif_iuran.sql`

### 2. Konfigurasi Backend (`backend/.env`)
Salin `backend/.env.example` menjadi `backend/.env`, lalu isi `DATABASE_URL` (password PostgreSQL Anda) dan `JWT_SECRET` (minimal 32 karakter acak):
```env
PORT=3001
DATABASE_URL=postgresql://postgres:PASSWORD_ANDA@localhost:5432/db_perumahan
JWT_SECRET=ganti_dengan_secret_acak_minimal_32_karakter
CORS_ORIGIN=http://localhost:5173
```

### 3. Install Dependensi & Set Password Awal Admin
```powershell
npm install
npm --prefix backend install
npm --prefix backend run set-password -- admin password_admin_anda
```

### 4. Jalankan Backend API & Frontend
Buka **2 terminal PowerShell**:
- **Terminal 1 (Backend API — port `3001`):**
  ```powershell
  npm run dev:api
  ```
- **Terminal 2 (Frontend SvelteKit — port `5173`):**
  ```powershell
  npm run dev
  ```

Buka browser ke `http://localhost:5173`. Login pengurus menggunakan username `admin` dan password yang baru Anda atur pada langkah 3.

---

## Build & Deploy ke Vercel (Services)
Proyek ini dikonfigurasi untuk **Vercel Services** (`app` SvelteKit di `/` + `backend` Express di `/api`) menggunakan `@sveltejs/adapter-vercel`:
1. Pastikan Environment Variables berikut terisi di Project Settings Vercel:
   - `DATABASE_URL` (PostgreSQL cloud, mis. Neon / Supabase)
   - `JWT_SECRET` (minimal 32 karakter acak)
   - `CORS_ORIGIN` (URL deployment Vercel Anda, mis. `https://kas-rt-svelte.vercel.app`)
2. Untuk pengembangan lokal, `npm run dev:api` dan `npm run dev` tetap berjalan seperti biasa.
   *(Catatan Windows: menjalankan `npm run build` lokal dengan `@sveltejs/adapter-vercel` memerlukan Windows Developer Mode aktif karena pembuatan symlink di `.vercel/output`; build otomatis berjalan mulus di lingkungan Linux Vercel.)*
