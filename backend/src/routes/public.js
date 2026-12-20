import crypto from 'node:crypto';
import { Router } from 'express';
import { query, resolveDefaultOrg } from '../db.js';
import { mapPengaduanDto, mapSuratDto } from '../mappers.js';

const router = Router();

function generateTicketCode(prefix) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

router.post('/surat', async (req, res, next) => {
  try {
    const namaPemohon = String(req.body?.nama_pemohon || '').trim();
    const nikNoRumah = String(req.body?.nik_no_rumah || '').trim();
    const noWa = String(req.body?.no_wa || '').trim();
    const jenisLayanan = String(req.body?.jenis_layanan || '').trim();

    if (!namaPemohon || !noWa || !jenisLayanan) {
      return res.status(400).json({
        error: 'Nama pemohon, nomor WhatsApp, dan jenis layanan surat wajib diisi.'
      });
    }

    const { org } = await resolveDefaultOrg();
    const kodeTiket = generateTicketCode('SRT');

    const insertRes = await query(
      `INSERT INTO pengajuan_surat (
         organisasi_id, warga_id, kode_tiket, tanggal_pengajuan,
         jenis_layanan, nama_pemohon, no_wa, nik_no_rumah, status
       )
       VALUES ($1, NULL, $2, CURRENT_DATE, $3, $4, $5, $6, 'PENDING')
       RETURNING id, kode_tiket, tanggal_pengajuan, jenis_layanan, nama_pemohon, no_wa, nik_no_rumah, nomor_surat, status`,
      [org.id, kodeTiket, jenisLayanan, namaPemohon, noWa, nikNoRumah || null]
    );

    return res.status(201).json({ item: mapSuratDto(insertRes.rows[0]) });
  } catch (err) {
    return next(err);
  }
});

router.post('/pengaduan', async (req, res, next) => {
  try {
    const namaPengadu = String(req.body?.nama_pengadu || '').trim();
    const noWa = String(req.body?.no_wa || '').trim();
    const jenisLayanan = String(req.body?.jenis_layanan || 'Pengaduan Warga').trim();
    const lokasiKejadian = String(req.body?.lokasi_kejadian || '').trim();
    const detailPengaduan = String(req.body?.detail_pengaduan || '').trim();

    if (!namaPengadu || !detailPengaduan) {
      return res.status(400).json({
        error: 'Nama pelapor dan detail pengaduan wajib diisi.'
      });
    }

    const { org } = await resolveDefaultOrg();
    const kodeTiket = generateTicketCode('ADN');
    const judul = detailPengaduan.slice(0, 120);

    const insertRes = await query(
      `INSERT INTO laporan_warga (
         organisasi_id, pelapor_id, kode_tiket, tanggal_laporan,
         kategori, nama_pelapor, no_wa, lokasi_kejadian, judul, deskripsi, status
       )
       VALUES ($1, NULL, $2, CURRENT_DATE, $3, $4, $5, $6, $7, $8, 'PENDING')
       RETURNING id, kode_tiket, tanggal_laporan, kategori, nama_pelapor, no_wa, lokasi_kejadian, deskripsi, status`,
      [
        org.id,
        kodeTiket,
        jenisLayanan,
        namaPengadu,
        noWa || null,
        lokasiKejadian || null,
        judul,
        detailPengaduan
      ]
    );

    return res.status(201).json({ item: mapPengaduanDto(insertRes.rows[0]) });
  } catch (err) {
    return next(err);
  }
});

export default router;
