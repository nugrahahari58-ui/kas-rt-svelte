import { Router } from 'express';
import { getPool, getRingkasanKas, query, resolveDefaultOrg } from '../db.js';
import { isSuperAdminRole, requireAuth } from '../middleware/auth.js';
import {
  computeRingkasanDemografi,
  mapAdminIuranDto,
  mapAdminKasKeluarDto,
  mapAgendaDto,
  mapAsetDto,
  mapCeklistTanpaKasDto,
  mapPeminjamanAsetDto,
  mapPengaduanDto,
  mapPengumumanDto,
  mapPropertiHunianDto,
  mapPublicIuranDto,
  mapPublicKasKeluarDto,
  mapSettingsDto,
  mapSuratDto,
  mapTarifIuranDto,
  mapUmkmDto,
  mapWargaDto,
  redactRingkasanKas
} from '../mappers.js';

const router = Router();

async function fetchStatsWarga(organisasiId) {
  const res = await query(
    `SELECT
       COUNT(*) FILTER (WHERE status_warga = 'AKTIF')::INTEGER AS total_aktif,
       COUNT(*) FILTER (WHERE status_warga = 'AKTIF' AND hubungan_keluarga = 'KEPALA_KELUARGA')::INTEGER AS kepala_keluarga,
       COUNT(*) FILTER (WHERE status_warga = 'AKTIF' AND jenis_kelamin = 'LAKI_LAKI')::INTEGER AS laki_laki,
       COUNT(*) FILTER (WHERE status_warga = 'AKTIF' AND jenis_kelamin = 'PEREMPUAN')::INTEGER AS perempuan
     FROM warga
     WHERE organisasi_id = $1`,
    [organisasiId]
  );
  const row = res.rows[0] || {};
  return {
    total_aktif: Number(row.total_aktif || 0),
    kepala_keluarga: Number(row.kepala_keluarga || 0),
    laki_laki: Number(row.laki_laki || 0),
    perempuan: Number(row.perempuan || 0)
  };
}

async function fetchCommonPublicSlices(organisasiId) {
  const [ringkasanKas, statsWarga, asetRes, agendaRes, pengumumanRes, umkmRes] = await Promise.all([
    getRingkasanKas(null, organisasiId),
    fetchStatsWarga(organisasiId),
    query(
      `SELECT id, kode_aset, nama_barang, kategori, jumlah_total, jumlah_tersedia, kondisi_fisik, keterangan_lokasi
       FROM aset
       WHERE organisasi_id = $1
       ORDER BY dibuat_pada ASC`,
      [organisasiId]
    ),
    query(
      `SELECT kode_agenda, judul_kegiatan, kategori, waktu_mulai, label_jadwal, lokasi, status
       FROM agenda_kegiatan
       WHERE organisasi_id = $1
       ORDER BY waktu_mulai DESC NULLS LAST, dibuat_pada DESC`,
      [organisasiId]
    ),
    query(
      `SELECT kode_pengumuman, tanggal, tipe, judul, isi_pengumuman
       FROM pengumuman
       WHERE organisasi_id = $1
       ORDER BY disematkan DESC, tanggal DESC, dibuat_pada DESC`,
      [organisasiId]
    ),
    query(
      `SELECT id, kode_umkm, nama_pemilik, nama_usaha, kategori_usaha, deskripsi, no_hp, alamat_lokasi, status
       FROM umkm
       WHERE organisasi_id = $1
       ORDER BY dibuat_pada DESC`,
      [organisasiId]
    )
  ]);

  return {
    ringkasanKas,
    statsWarga,
    aset: asetRes.rows.map(mapAsetDto),
    agenda: agendaRes.rows.map(mapAgendaDto),
    pengumuman: pengumumanRes.rows.map(mapPengumumanDto),
    umkm: umkmRes.rows.map(mapUmkmDto)
  };
}

router.get('/health', async (_req, res) => {
  try {
    await getPool().query('SELECT 1');
    const { org } = await resolveDefaultOrg();
    return res.json({ ok: true, db: 'connected', organisasi_id: org.id });
  } catch (err) {
    return res.status(503).json({
      ok: false,
      db: 'disconnected',
      error: process.env.NODE_ENV === 'production' ? 'Layanan sedang tidak tersedia. Silakan coba beberapa saat lagi.' : err.message
    });
  }
});

// PII-safe public bootstrap: TIDAK PERNAH mengembalikan nik, no_hp warga, atau nama_pembayar
router.get('/bootstrap/public', async (_req, res, next) => {
  try {
    const { org, defaultJenisIuran } = await resolveDefaultOrg();
    const settings = mapSettingsDto(org, defaultJenisIuran);
    const isCardArusKasVisible = settings.setting_ui.visible_card_arus_kas;

    const [common, iuranRes, kasKeluarRes] = await Promise.all([
      fetchCommonPublicSlices(org.id),
      isCardArusKasVisible
        ? query(
            `SELECT kode_transaksi, nominal, kategori, bulan_periode, tahun_periode, tanggal_transaksi
             FROM buku_kas
             WHERE organisasi_id = $1 AND jenis_transaksi = 'PEMASUKAN'
             ORDER BY tanggal_transaksi DESC, dibuat_pada DESC`,
            [org.id]
          )
        : Promise.resolve({ rows: [] }),
      isCardArusKasVisible
        ? query(
            `SELECT kode_transaksi, keterangan, kategori, nominal, tanggal_transaksi
             FROM buku_kas
             WHERE organisasi_id = $1 AND jenis_transaksi = 'PENGELUARAN'
             ORDER BY tanggal_transaksi DESC, dibuat_pada DESC`,
            [org.id]
          )
        : Promise.resolve({ rows: [] })
    ]);

    const ringkasanKas = isCardArusKasVisible
      ? redactRingkasanKas(common.ringkasanKas, settings.visibilitas_keuangan)
      : redactRingkasanKas(common.ringkasanKas, {
          saldo_awal: false,
          pemasukan_iuran: false,
          kas_keluar: false,
          sisa_saldo_kas: false
        });

    return res.json({
      settings,
      ...common,
      ringkasanKas,
      iuran: isCardArusKasVisible ? iuranRes.rows.map(mapPublicIuranDto) : [],
      kasKeluar: isCardArusKasVisible ? kasKeluarRes.rows.map(mapPublicKasKeluarDto) : []
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/bootstrap/admin', requireAuth, async (req, res, next) => {
  try {
    const { org, defaultJenisIuran } = await resolveDefaultOrg();
    const [
      common,
      wargaRes,
      iuranRes,
      kasKeluarRes,
      suratRes,
      pinjamRes,
      pengaduanRes,
      tarifRes,
      ceklistTanpaKasRes,
      propertiRes
    ] = await Promise.all([
      fetchCommonPublicSlices(org.id),
      query(
        `SELECT
           w.id,
           w.kode_warga,
           kk.nomor_kk,
           w.nik,
           w.nama_lengkap,
           p.properti_id,
           p.nomor_rumah,
           w.jenis_kelamin,
           w.agama,
           w.tanggal_lahir,
           w.status_tinggal,
           w.status_perkawinan,
           w.hubungan_keluarga,
           w.nomor_hp,
           w.status_warga,
           w.kategori_iuran,
           w.keterangan_iuran,
           w.data_tambahan
         FROM warga w
         INNER JOIN kartu_keluarga kk ON kk.id = w.kartu_keluarga_id
         LEFT JOIN LATERAL (
           SELECT pr.id AS properti_id, pr.nomor_rumah
           FROM penghuni_properti pp
           INNER JOIN properti pr ON pr.id = pp.properti_id
           WHERE pp.kartu_keluarga_id = w.kartu_keluarga_id
             AND pp.aktif = TRUE
           ORDER BY pp.tanggal_mulai DESC, pp.dibuat_pada DESC
           LIMIT 1
         ) p ON TRUE
         WHERE w.organisasi_id = $1
         ORDER BY w.kode_warga ASC, w.dibuat_pada ASC`,
        [org.id]
      ),
      query(
        `SELECT
           bk.id,
           bk.kode_transaksi,
           bk.warga_id,
           w.kode_warga,
           w.nama_lengkap AS nama_warga,
           bk.nama_pembayar,
           bk.bulan_periode,
           bk.tahun_periode,
           bk.kategori,
           bk.nominal,
           bk.tanggal_transaksi,
           COALESCE(u.username, 'admin') AS petugas
         FROM buku_kas bk
         LEFT JOIN warga w ON w.id = bk.warga_id
         LEFT JOIN pengguna u ON u.id = bk.dicatat_oleh
         WHERE bk.organisasi_id = $1 AND bk.jenis_transaksi = 'PEMASUKAN'
         ORDER BY bk.tanggal_transaksi DESC, bk.dibuat_pada DESC`,
        [org.id]
      ),
      query(
        `SELECT
           bk.id,
           bk.kode_transaksi,
           bk.keterangan,
           bk.kategori,
           bk.nominal,
           bk.tanggal_transaksi,
           COALESCE(u.username, 'admin') AS petugas
         FROM buku_kas bk
         LEFT JOIN pengguna u ON u.id = bk.dicatat_oleh
         WHERE bk.organisasi_id = $1 AND bk.jenis_transaksi = 'PENGELUARAN'
         ORDER BY bk.tanggal_transaksi DESC, bk.dibuat_pada DESC`,
        [org.id]
      ),
      query(
        `SELECT id, kode_tiket, tanggal_pengajuan, jenis_layanan, nama_pemohon, no_wa, nik_no_rumah, nomor_surat, status
         FROM pengajuan_surat
         WHERE organisasi_id = $1
         ORDER BY tanggal_pengajuan DESC, dibuat_pada DESC`,
        [org.id]
      ),
      query(
        `SELECT
           pa.id,
           pa.kode_tiket,
           pa.tanggal_pinjam,
           pa.nama_peminjam,
           pa.no_wa,
           pa.no_rumah,
           a.nama_barang,
           pa.jumlah_unit,
           pa.status
         FROM peminjaman_aset pa
         INNER JOIN aset a ON a.id = pa.aset_id
         WHERE pa.organisasi_id = $1
         ORDER BY pa.tanggal_pinjam DESC, pa.dibuat_pada DESC`,
        [org.id]
      ),
      query(
        `SELECT id, kode_tiket, tanggal_laporan, kategori, nama_pelapor, no_wa, lokasi_kejadian, deskripsi, status
         FROM laporan_warga
         WHERE organisasi_id = $1
         ORDER BY tanggal_laporan DESC, dibuat_pada DESC`,
        [org.id]
      ),
      query(
        `SELECT
           ti.id,
           ti.jenis_iuran_id,
           ji.nama_iuran,
           ti.nominal,
           ti.berlaku_mulai,
           ti.berlaku_sampai,
           ti.keterangan,
           ti.aktif
         FROM tarif_iuran ti
         INNER JOIN jenis_iuran ji ON ji.id = ti.jenis_iuran_id
         WHERE ti.organisasi_id = $1
         ORDER BY ti.berlaku_mulai DESC, ti.dibuat_pada DESC`,
        [org.id]
      ),
      query(
        `SELECT
           t.id AS id_tagihan,
           w.id AS warga_id,
           w.kode_warga,
           t.bulan_periode,
           t.tahun_periode,
           t.nominal
         FROM tagihan t
         INNER JOIN warga w
           ON w.organisasi_id = t.organisasi_id
          AND w.kartu_keluarga_id = t.kartu_keluarga_id
          AND w.hubungan_keluarga = 'KEPALA_KELUARGA'
          AND w.status_warga = 'AKTIF'
         WHERE t.organisasi_id = $1
           AND t.status = 'LUNAS'
           AND t.bulan_periode IS NOT NULL
           AND NOT EXISTS (
             SELECT 1
             FROM buku_kas bk
             WHERE bk.organisasi_id = t.organisasi_id
               AND bk.warga_id = w.id
               AND bk.jenis_transaksi = 'PEMASUKAN'
               AND bk.bulan_periode = t.bulan_periode
               AND bk.tahun_periode = t.tahun_periode
           )
         ORDER BY t.tahun_periode DESC, t.bulan_periode DESC`,
        [org.id]
      ),
      query(
        `SELECT *
         FROM v_ringkasan_properti_hunian
         WHERE organisasi_id = $1
         ORDER BY blok ASC NULLS LAST, nomor_rumah ASC`,
        [org.id]
      )
    ]);

    const settings = mapSettingsDto(org, defaultJenisIuran);
    const ringkasanKas = isSuperAdminRole(req.user?.role)
      ? common.ringkasanKas
      : redactRingkasanKas(common.ringkasanKas, settings.visibilitas_keuangan);
    const properti = propertiRes.rows.map(mapPropertiHunianDto);
    const ringkasan_demografi = computeRingkasanDemografi(properti);

    return res.json({
      settings,
      ...common,
      ringkasanKas,
      warga: wargaRes.rows.map(mapWargaDto),
      properti,
      ringkasan_demografi,
      iuran: iuranRes.rows.map(mapAdminIuranDto),
      ceklistTanpaKas: ceklistTanpaKasRes.rows.map(mapCeklistTanpaKasDto),
      kasKeluar: kasKeluarRes.rows.map(mapAdminKasKeluarDto),
      permohonanSurat: suratRes.rows.map(mapSuratDto),
      peminjamanAset: pinjamRes.rows.map(mapPeminjamanAsetDto),
      pengaduanSaran: pengaduanRes.rows.map(mapPengaduanDto),
      tarifIuran: tarifRes.rows.map(mapTarifIuranDto)
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
