# Sistem Informasi & Keuangan RT/RW (Svelte 5)

Proyek ini adalah aplikasi **Sistem Informasi & Keuangan RT/RW (KAS RT)** berbasis **Svelte 5 + Vite** dengan antarmuka modern **Hybrid Able Pro + Notus** (Light/Dark Mode, Theme Customizer 5 warna aksen, `Ctrl + K` Quick Search, grafik arus kas SVG, serta Toast & Confirm Dialog) dan penyimpanan lokal (`localStorage`) agar langsung bisa dicoba.

## Cara Menjalankan
1. Pastikan **Node.js** (v18+) sudah terpasang di komputer Anda.
2. Clone repository ini lalu masuk ke folder proyek:
   ```bash
   git clone <url-repository-github>
   cd kas-rt-svelte
   ```
3. Install dependensi:
   ```bash
   npm install
   ```
4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
5. Buka URL yang muncul di terminal (biasanya `http://localhost:5173`).

## Build Produksi
```bash
npm run build
npm run preview
```

## Akun Login Demo
- **Username:** `admin`
- **Password:** `bismillah`

*(Anda juga bisa klik tombol **Login Pengurus** di pojok kanan atas atau klik 2x pada logo RT RW di halaman depan).*

## Menghubungkan ke Google Apps Script (Opsional)
Lihat file `src/lib/api.js` untuk contoh pemanggilan `fetch()` ke endpoint Web App Google Apps Script (`doPost` / `doGet`).
