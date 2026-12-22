import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env') });
import express from 'express';
import cors from 'cors';
import { closePool } from './db.js';
import authRoutes from './routes/auth.js';
import bootstrapRoutes from './routes/bootstrap.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

const allowedOrigins = CORS_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api', bootstrapRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', adminRoutes);

// 404 handler untuk endpoint /api yang tidak dikenal
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

// Global error handler (mapping PostgreSQL SQLSTATE + tanpa kebocoran stack trace di produksi)
app.use((err, _req, res, _next) => {
  if (err?.status && err.status >= 400 && err.status < 600) {
    return res.status(err.status).json({ error: err.message });
  }

  // PostgreSQL error codes
  if (err?.code === '23505') {
    return res.status(409).json({
      error: 'Data duplikat terdeteksi (NIK, kode, atau periode sudah terdaftar).'
    });
  }
  if (err?.code === '22001') {
    return res.status(400).json({
      error: 'Panjang teks melebihi batas kolom database.'
    });
  }
  if (err?.code === '23514' || err?.code === '22P02' || err?.code === '23502') {
    return res.status(400).json({
      error: 'Data tidak valid atau melanggar aturan validasi database.'
    });
  }
  if (err?.code === '23503') {
    return res.status(409).json({
      error: 'Data tidak dapat dihapus atau diubah karena masih direferensikan oleh data lain.'
    });
  }
  if (err?.code === 'P0001') {
    return res.status(409).json({ error: err.message });
  }

  console.error('[API Error]', err);
  const message =
    process.env.NODE_ENV === 'production'
      ? 'Terjadi kesalahan internal pada server.'
      : err?.message || 'Terjadi kesalahan internal pada server.';
  return res.status(500).json({ error: message });
});

if (!process.env.VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(`[kas-rt-backend] Server berjalan di http://localhost:${PORT}`);
  });

  async function shutdown(signal) {
    console.log(`[kas-rt-backend] Menerima ${signal}, menutup server...`);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

export default app;
