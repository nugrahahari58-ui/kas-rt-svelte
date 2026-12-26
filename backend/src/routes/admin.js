import crypto from 'node:crypto';
import { Router } from 'express';
import { getRingkasanKas, query, resolveDefaultOrg, withTransaction } from '../db.js';
import { isSuperAdminRole, requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import {
  bulanToNumber,
  computeRingkasanDemografi,
  isUuid,
  mapAdminIuranDto,
  mapAdminKasKeluarDto,
  mapAsetDto,
  mapCeklistTanpaKasDto,
  mapGenderToDb,
  mapHubunganToDb,
  mapKategoriIuranToDb,
  mapKawinToDb,
  mapKondisiAsetToDb,
  mapPengaduanDto,
  mapPropertiHunianDto,
  mapRiwayatPenghuniDto,
  mapSettingsDto,
  mapStatusTiketToDb,
  mapStatusUmkmToDb,
  mapStatusWargaToDb,
  mapSuratDto,
  mapTarifIuranDto,
  mapTinggalToDb,
  mapUmkmDto,
  mapWargaDto,
  normalizeSettingUi,
  normalizeVisibilitasKeuangan,
  parseDemografiData,
  redactRingkasanKas
} from '../mappers.js';

const router = Router();
router.use(requireAuth);

function formatRingkasanForUser(ringkasanKas, org, defaultJenisIuran, user) {
  if (isSuperAdminRole(user?.role)) return ringkasanKas;
  const settings = mapSettingsDto(org, defaultJenisIuran);
  return redactRingkasanKas(ringkasanKas, settings.visibilitas_keuangan);
}

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateTxCode(prefix, dateStr) {
  const cleanDate = (dateStr || todayIso()).replace(/-/g, '').slice(0, 8);
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${cleanDate}-${rand}`;
}

export function extractBlok(nomorRumah) {
  if (!nomorRumah) return null;
  const trimmed = String(nomorRumah).trim();
  if (!trimmed) return null;
  const dottedMatch = trimmed.match(/^([A-Za-z]+)\.\s*([0-9]+[A-Za-z]?)/);
  if (dottedMatch) {
    return `${dottedMatch[1]}${dottedMatch[2]}`.toUpperCase().slice(0, 20);
  }
  const match = trimmed.match(/^([A-Za-z0-9]+)[\s/-]/);
  return match ? match[1].toUpperCase().slice(0, 20) : trimmed.slice(0, 1).toUpperCase();
}

function normalizeOptionalValue(val) {
  if (val == null) return null;
  const trimmed = String(val).trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed || lower === '-' || lower === '--' || lower === 'n/a') {
    return null;
  }
  return trimmed;
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_JENIS_HUBUNGAN = new Set(['PEMILIK', 'PENYEWA', 'MENUMPANG']);
const VALID_PROPERTI_STATUS_FILTER = new Set([
  'SEMUA',
  'DIHUNI_PEMILIK',
  'DISEWAKAN',
  'KOSONG',
  'FASUM'
]);

function isValidIsoDate(val) {
  if (typeof val !== 'string' || !ISO_DATE_REGEX.test(val.trim())) {
    return false;
  }
  const [y, m, d] = val.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function parseNonNegativeIntField(raw, fieldLabel) {
  if (raw === '' || raw === null || raw === undefined) {
    return { value: 0, error: null };
  }
  if (typeof raw === 'boolean') {
    return { value: 0, error: `${fieldLabel} harus berupa bilangan bulat >= 0.` };
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) {
    return { value: 0, error: `${fieldLabel} harus berupa bilangan bulat >= 0.` };
  }
  return { value: n, error: null };
}

function parseDemografiPayload(body, existingDataTambahan = null) {
  const baseObj =
    existingDataTambahan &&
    typeof existingDataTambahan === 'object' &&
    !Array.isArray(existingDataTambahan)
      ? { ...existingDataTambahan }
      : {};
  const existingDemo = parseDemografiData(baseObj);

  const fields = [
    ['pria', 'Jumlah pria'],
    ['wanita', 'Jumlah wanita'],
    ['anak_l', 'Jumlah anak laki-laki'],
    ['anak_p', 'Jumlah anak perempuan']
  ];

  let anyCountProvided = false;
  const nextCounts = {
    pria: existingDemo.pria,
    wanita: existingDemo.wanita,
    anak_l: existingDemo.anak_l,
    anak_p: existingDemo.anak_p
  };

  for (const [key, label] of fields) {
    if (body && body[key] !== undefined) {
      anyCountProvided = true;
      const parsed = parseNonNegativeIntField(body[key], label);
      if (parsed.error) {
        return { dataTambahan: null, error: parsed.error };
      }
      nextCounts[key] = parsed.value;
    }
  }

  let catatan = existingDemo.catatan_kependudukan;
  if (body && body.catatan_kependudukan !== undefined) {
    catatan =
      body.catatan_kependudukan === null ? '' : String(body.catatan_kependudukan).trim().slice(0, 300);
  }

  const computedSum =
    nextCounts.pria + nextCounts.wanita + nextCounts.anak_l + nextCounts.anak_p;
  const jumlahJiwa =
    anyCountProvided || !existingDataTambahan
      ? computedSum
      : computedSum > 0
        ? computedSum
        : existingDemo.jumlah_jiwa;

  return {
    dataTambahan: {
      ...baseObj,
      pria: nextCounts.pria,
      wanita: nextCounts.wanita,
      anak_l: nextCounts.anak_l,
      anak_p: nextCounts.anak_p,
      jumlah_jiwa: jumlahJiwa,
      catatan_kependudukan: catatan
    },
    error: null
  };
}

function normalizeJenisHubungan(raw, fallback = 'PENYEWA') {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  const upper = String(raw).trim().toUpperCase();
  return VALID_JENIS_HUBUNGAN.has(upper) ? upper : null;
}

async function fetchWargaByIdOrCode(client, orgId, idOrCode) {
  const baseSelect = `SELECT
       w.id,
       w.kode_warga,
       w.kartu_keluarga_id,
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
     ) p ON TRUE`;

  const sql = isUuid(idOrCode)
    ? baseSelect + ' WHERE w.organisasi_id = $1 AND w.id = $2::uuid LIMIT 1'
    : baseSelect + ' WHERE w.organisasi_id = $1 AND w.kode_warga = $2 LIMIT 1';

  const res = await client.query(sql, [orgId, idOrCode]);
  return res.rows[0] || null;
}

async function upsertPropertiAndKk(
  client,
  orgId,
  {
    nomorRumah,
    nomorKk,
    nik,
    statusTinggalDb,
    kategoriIuranDb,
    enforceSingleOccupant = false,
    currentKartuKeluargaId = null
  }
) {
  const cleanRumah = String(nomorRumah || '').trim();
  const blok = extractBlok(cleanRumah);
  const statusHunian =
    kategoriIuranDb === 'KOSONG'
      ? 'KOSONG'
      : statusTinggalDb === 'KONTRAK' || statusTinggalDb === 'KOST'
        ? 'DISEWAKAN'
        : 'DIHUNI_PEMILIK';

  let cleanKk = String(nomorKk || '').trim();
  if (!cleanKk) {
    const digits = String(nik || '').replace(/\D/g, '');
    const suffix = digits ? digits.slice(-14) : crypto.randomBytes(4).toString('hex').toUpperCase();
    cleanKk = `KK-${suffix}`.slice(0, 20);
  }

  let propRes = await client.query(
    `SELECT id, jenis_properti FROM properti WHERE organisasi_id = $1 AND nomor_rumah = $2 LIMIT 1`,
    [orgId, cleanRumah]
  );
  let propertiId = propRes.rows[0]?.id;
  if (propRes.rows[0]?.jenis_properti === 'FASUM') {
    const err = new Error(`Properti ${cleanRumah} adalah Fasum dan tidak dapat ditempati warga.`);
    err.status = 400;
    throw err;
  }

  let kkRes = await client.query(
    `SELECT id FROM kartu_keluarga WHERE organisasi_id = $1 AND nomor_kk = $2 LIMIT 1`,
    [orgId, cleanKk]
  );
  let kartuKeluargaId = kkRes.rows[0]?.id;

  // Guard: cegah duplikasi penghuni aktif pada 1 rumah yang sama (harus lewat Ganti Penghuni)
  if (enforceSingleOccupant && propertiId) {
    const allowedKkId = kartuKeluargaId || currentKartuKeluargaId || null;
    const activeOccRes = await client.query(
      `SELECT id, kartu_keluarga_id
       FROM penghuni_properti
       WHERE properti_id = $1 AND aktif = TRUE
       LIMIT 1`,
      [propertiId]
    );
    if (
      activeOccRes.rows.length > 0 &&
      (!allowedKkId || activeOccRes.rows[0].kartu_keluarga_id !== allowedKkId)
    ) {
      const err = new Error(
        `Rumah ${cleanRumah} masih memiliki penghuni aktif. Gunakan aksi Ganti Penghuni untuk memindahkan penghuni lama.`
      );
      err.status = 409;
      throw err;
    }
  }

  if (!propertiId) {
    propRes = await client.query(
      `INSERT INTO properti (organisasi_id, blok, nomor_rumah, jenis_properti, status_hunian, aktif)
       VALUES ($1, $2, $3, 'RUMAH_TINGGAL', $4, TRUE)
       RETURNING id`,
      [orgId, blok, cleanRumah, statusHunian]
    );
    propertiId = propRes.rows[0].id;
  } else {
    await client.query(
      `UPDATE properti
       SET blok = COALESCE($1, blok),
           status_hunian = $2
       WHERE id = $3 AND organisasi_id = $4`,
      [blok, statusHunian, propertiId, orgId]
    );
  }

  const statusKependudukan = statusTinggalDb === 'TETAP' ? 'WARGA_TETAP' : 'DOMISILI';
  if (!kartuKeluargaId) {
    kkRes = await client.query(
      `INSERT INTO kartu_keluarga (organisasi_id, nomor_kk, status_kependudukan, aktif)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id`,
      [orgId, cleanKk, statusKependudukan]
    );
    kartuKeluargaId = kkRes.rows[0].id;
  }

  await client.query(
    `UPDATE penghuni_properti
     SET aktif = FALSE,
         tanggal_selesai = GREATEST(tanggal_mulai, CURRENT_DATE)
     WHERE kartu_keluarga_id = $1
       AND properti_id <> $2
       AND aktif = TRUE`,
    [kartuKeluargaId, propertiId]
  );

  const hubunganProp =
    statusTinggalDb === 'KONTRAK' || statusTinggalDb === 'KOST' ? 'PENYEWA' : 'PEMILIK';
  const existingLink = await client.query(
    `SELECT id FROM penghuni_properti
     WHERE properti_id = $1 AND kartu_keluarga_id = $2 AND aktif = TRUE
     LIMIT 1`,
    [propertiId, kartuKeluargaId]
  );
  if (existingLink.rows.length > 0) {
    await client.query(
      `UPDATE penghuni_properti
       SET jenis_hubungan = $1,
           diperbarui_pada = NOW()
       WHERE id = $2`,
      [hubunganProp, existingLink.rows[0].id]
    );
  } else {
    await client.query(
      `INSERT INTO penghuni_properti (properti_id, kartu_keluarga_id, jenis_hubungan, tanggal_mulai, aktif)
       VALUES ($1, $2, $3, CURRENT_DATE, TRUE)`,
      [propertiId, kartuKeluargaId, hubunganProp]
    );
  }

  return { propertiId, kartuKeluargaId, nomorKk: cleanKk };
}

const NEXT_KODE_SQL = {
  warga:
    'SELECT COALESCE(MAX(SUBSTRING(kode_warga FROM $2)::INTEGER), 0) AS max_num FROM warga WHERE organisasi_id = $1',
  aset:
    'SELECT COALESCE(MAX(SUBSTRING(kode_aset FROM $2)::INTEGER), 0) AS max_num FROM aset WHERE organisasi_id = $1',
  umkm:
    'SELECT COALESCE(MAX(SUBSTRING(kode_umkm FROM $2)::INTEGER), 0) AS max_num FROM umkm WHERE organisasi_id = $1'
};

async function generateNextKode(client, entityKey, prefix, orgId, padLen = 3) {
  const sql = NEXT_KODE_SQL[entityKey];
  if (!sql) {
    throw new Error('Entitas generator kode tidak dikenal.');
  }
  const regexPattern = `^${prefix}-([0-9]+)$`;
  const res = await client.query(sql, [orgId, regexPattern]);
  const nextNum = Number(res.rows[0]?.max_num || 0) + 1;
  return `${prefix}-${String(nextNum).padStart(padLen, '0')}`;
}

function getWargaLengthError({ noRumah, nik, noHp }) {
  if (noRumah && noRumah.length > 30) {
    return 'Nomor rumah maksimal 30 karakter.';
  }
  if (nik && nik.length > 16) {
    return 'NIK maksimal 16 karakter.';
  }
  if (noHp && noHp.length > 20) {
    return 'Nomor HP maksimal 20 karakter.';
  }
  return null;
}

// =============================================================================
// 1. WARGA CRUD
// =============================================================================

router.post('/warga', async (req, res, next) => {
  try {
    const nik = normalizeOptionalValue(req.body?.nik);
    const nama = String(req.body?.nama || '').trim();
    const noRumah = String(req.body?.no_rumah || '').trim();
    const noKk = String(req.body?.no_kk || '').trim();
    const jenisKelaminDb = mapGenderToDb(req.body?.jenis_kelamin);
    const agama = req.body?.agama ? String(req.body.agama).trim() : null;
    const tanggalLahir = req.body?.tanggal_lahir ? String(req.body.tanggal_lahir).trim() : null;
    const statusTinggalDb = mapTinggalToDb(req.body?.status_tinggal);
    const statusKawinDb = mapKawinToDb(req.body?.status_pernikahan);
    const hubunganDb = mapHubunganToDb(req.body?.posisi_keluarga);
    const noHp = normalizeOptionalValue(req.body?.no_hp);
    const statusWargaDb = req.body?.status_warga ? mapStatusWargaToDb(req.body.status_warga) : 'AKTIF';
    const kategoriIuranDb = mapKategoriIuranToDb(req.body?.kategori_iuran);
    const rawKeteranganIuran = normalizeOptionalValue(req.body?.keterangan_iuran);
    const keteranganIuran = rawKeteranganIuran ? rawKeteranganIuran.slice(0, 120) : null;

    if (!nama || !noRumah) {
      return res.status(400).json({ error: 'Nama lengkap dan nomor rumah wajib diisi.' });
    }
    const lengthError = getWargaLengthError({ noRumah, nik, noHp });
    if (lengthError) {
      return res.status(400).json({ error: lengthError });
    }
    if (!jenisKelaminDb) {
      return res.status(400).json({ error: 'Jenis kelamin tidak valid.' });
    }
    if (!statusWargaDb) {
      return res.status(400).json({ error: 'Status warga tidak valid.' });
    }
    const { dataTambahan, error: demoError } = parseDemografiPayload(req.body, null);
    if (demoError) {
      return res.status(400).json({ error: demoError });
    }

    const created = await withTransaction(async (client) => {
      const { org } = await resolveDefaultOrg(client);
      const { kartuKeluargaId } = await upsertPropertiAndKk(client, org.id, {
        nomorRumah: noRumah,
        nomorKk: noKk,
        nik,
        statusTinggalDb,
        kategoriIuranDb,
        enforceSingleOccupant: statusWargaDb === 'AKTIF'
      });

      const kodeWarga = await generateNextKode(client, 'warga', 'W', org.id, 3);

      const ins = await client.query(
        `INSERT INTO warga (
           organisasi_id, kartu_keluarga_id, kode_warga, nik, nama_lengkap,
           jenis_kelamin, tanggal_lahir, hubungan_keluarga, nomor_hp, agama,
           status_perkawinan, status_tinggal, status_warga, kategori_iuran, keterangan_iuran,
           data_tambahan
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8, $9, $10, $11, $12, $13, $14, $15, $16::jsonb)
         RETURNING id`,
        [
          org.id,
          kartuKeluargaId,
          kodeWarga,
          nik,
          nama,
          jenisKelaminDb,
          tanggalLahir || null,
          hubunganDb,
          noHp,
          agama,
          statusKawinDb,
          statusTinggalDb,
          statusWargaDb,
          kategoriIuranDb,
          keteranganIuran,
          JSON.stringify(dataTambahan)
        ]
      );

      const fullRow = await fetchWargaByIdOrCode(client, org.id, ins.rows[0].id);
      return mapWargaDto(fullRow);
    });

    return res.status(201).json({ item: created });
  } catch (err) {
    return next(err);
  }
});

router.put('/warga/:id', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const updated = await withTransaction(async (client) => {
      const { org } = await resolveDefaultOrg(client);
      const existing = await fetchWargaByIdOrCode(client, org.id, idParam);
      if (!existing) {
        const err = new Error('Data warga tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      const nik =
        req.body?.nik !== undefined
          ? normalizeOptionalValue(req.body.nik)
          : normalizeOptionalValue(existing.nik);
      const nama = req.body?.nama !== undefined ? String(req.body.nama).trim() : existing.nama_lengkap;
      const noRumah =
        req.body?.no_rumah !== undefined ? String(req.body.no_rumah).trim() : existing.nomor_rumah;
      const noKk = req.body?.no_kk !== undefined ? String(req.body.no_kk).trim() : existing.nomor_kk;
      const jenisKelaminDb =
        req.body?.jenis_kelamin !== undefined
          ? mapGenderToDb(req.body.jenis_kelamin)
          : existing.jenis_kelamin;
      const agama = req.body?.agama !== undefined ? String(req.body.agama || '').trim() || null : existing.agama;
      const tanggalLahir =
        req.body?.tanggal_lahir !== undefined
          ? String(req.body.tanggal_lahir || '').trim() || null
          : existing.tanggal_lahir;
      const statusTinggalDb =
        req.body?.status_tinggal !== undefined
          ? mapTinggalToDb(req.body.status_tinggal)
          : existing.status_tinggal;
      const statusKawinDb =
        req.body?.status_pernikahan !== undefined
          ? mapKawinToDb(req.body.status_pernikahan)
          : existing.status_perkawinan;
      const hubunganDb =
        req.body?.posisi_keluarga !== undefined
          ? mapHubunganToDb(req.body.posisi_keluarga)
          : existing.hubungan_keluarga;
      const noHp =
        req.body?.no_hp !== undefined
          ? normalizeOptionalValue(req.body.no_hp)
          : normalizeOptionalValue(existing.nomor_hp);
      const statusWargaDb =
        req.body?.status_warga !== undefined
          ? mapStatusWargaToDb(req.body.status_warga)
          : existing.status_warga;
      const kategoriIuranDb =
        req.body?.kategori_iuran !== undefined
          ? mapKategoriIuranToDb(req.body.kategori_iuran)
          : existing.kategori_iuran || 'AKTIF';
      const rawKeteranganIuran =
        req.body?.keterangan_iuran !== undefined
          ? normalizeOptionalValue(req.body.keterangan_iuran)
          : normalizeOptionalValue(existing.keterangan_iuran);
      const keteranganIuran = rawKeteranganIuran ? rawKeteranganIuran.slice(0, 120) : null;

      if (!nama || !noRumah) {
        const err = new Error('Nama lengkap dan nomor rumah wajib diisi.');
        err.status = 400;
        throw err;
      }
      const lengthError = getWargaLengthError({ noRumah, nik, noHp });
      if (lengthError) {
        const err = new Error(lengthError);
        err.status = 400;
        throw err;
      }
      if (!jenisKelaminDb || !statusWargaDb) {
        const err = new Error('Nilai jenis kelamin atau status warga tidak valid.');
        err.status = 400;
        throw err;
      }
      const { dataTambahan, error: demoError } = parseDemografiPayload(
        req.body,
        existing.data_tambahan
      );
      if (demoError) {
        const err = new Error(demoError);
        err.status = 400;
        throw err;
      }

      let kartuKeluargaId = existing.kartu_keluarga_id;
      const kategoriChanged = kategoriIuranDb !== (existing.kategori_iuran || 'AKTIF');
      const statusTinggalChanged = statusTinggalDb !== existing.status_tinggal;
      const reactivated = statusWargaDb === 'AKTIF' && existing.status_warga !== 'AKTIF';
      if (
        noRumah !== existing.nomor_rumah ||
        (noKk && noKk !== existing.nomor_kk) ||
        kategoriChanged ||
        statusTinggalChanged ||
        reactivated
      ) {
        const linked = await upsertPropertiAndKk(client, org.id, {
          nomorRumah: noRumah,
          nomorKk: noKk || existing.nomor_kk,
          nik,
          statusTinggalDb,
          kategoriIuranDb,
          enforceSingleOccupant: statusWargaDb === 'AKTIF',
          currentKartuKeluargaId: existing.kartu_keluarga_id
        });
        kartuKeluargaId = linked.kartuKeluargaId;
      }

      await client.query(
        `UPDATE warga
         SET kartu_keluarga_id = $1,
             nik = $2,
             nama_lengkap = $3,
             jenis_kelamin = $4,
             tanggal_lahir = $5::date,
             hubungan_keluarga = $6,
             nomor_hp = $7,
             agama = $8,
             status_perkawinan = $9,
             status_tinggal = $10,
             status_warga = $11,
             kategori_iuran = $12,
             keterangan_iuran = $13,
             data_tambahan = $14::jsonb
         WHERE id = $15 AND organisasi_id = $16`,
        [
          kartuKeluargaId,
          nik,
          nama,
          jenisKelaminDb,
          tanggalLahir,
          hubunganDb,
          noHp,
          agama,
          statusKawinDb,
          statusTinggalDb,
          statusWargaDb,
          kategoriIuranDb,
          keteranganIuran,
          JSON.stringify(dataTambahan),
          existing.id,
          org.id
        ]
      );

      const fullRow = await fetchWargaByIdOrCode(client, org.id, existing.id);
      return mapWargaDto(fullRow);
    });

    return res.json({ item: updated });
  } catch (err) {
    return next(err);
  }
});

router.patch('/warga/:id/status', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const statusDb = mapStatusWargaToDb(req.body?.status_warga);
    if (!statusDb) {
      return res.status(400).json({ error: "Status warga harus 'Aktif', 'Pindah', atau 'Meninggal'." });
    }

    const updated = await withTransaction(async (client) => {
      const { org } = await resolveDefaultOrg(client);
      const existing = await fetchWargaByIdOrCode(client, org.id, idParam);
      if (!existing) {
        const err = new Error('Data warga tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      await client.query(
        `UPDATE warga SET status_warga = $1 WHERE id = $2 AND organisasi_id = $3`,
        [statusDb, existing.id, org.id]
      );

      const fullRow = await fetchWargaByIdOrCode(client, org.id, existing.id);
      return mapWargaDto(fullRow);
    });

    return res.json({ item: updated });
  } catch (err) {
    return next(err);
  }
});

router.delete('/warga/:id', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const { org } = await resolveDefaultOrg();
    const byUuid = isUuid(idParam);

    const delSql = byUuid
      ? 'DELETE FROM warga WHERE organisasi_id = $1 AND id = $2::uuid RETURNING id'
      : 'DELETE FROM warga WHERE organisasi_id = $1 AND kode_warga = $2 RETURNING id';
    const del = await query(delSql, [org.id, idParam]);

    if (del.rowCount === 0) {
      return res.status(404).json({ error: 'Data warga tidak ditemukan.' });
    }
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// 2. ARUS KAS & CEKLIST IURAN
// =============================================================================

router.post('/iuran', async (req, res, next) => {
  try {
    const idWargaRaw = String(req.body?.id_warga || 'EXTERNAL').trim();
    const namaPembayarRaw = String(req.body?.nama_pembayar || '').trim();
    const bulanNum = req.body?.bulan ? bulanToNumber(req.body.bulan) : null;
    const tahunNum = req.body?.tahun ? Number(req.body.tahun) : null;
    const kategori = String(req.body?.kategori || '').trim();
    const jumlah = Number(req.body?.jumlah);
    const tanggalBayar = String(req.body?.tanggal_bayar || todayIso()).trim();
    const propertiIdRaw = req.body?.properti_id ? String(req.body.properti_id).trim() : '';

    if (!kategori || !Number.isFinite(jumlah) || jumlah <= 0) {
      return res.status(400).json({ error: 'Kategori dan nominal pemasukan (> 0) wajib diisi.' });
    }
    if (req.body?.bulan && !bulanNum) {
      return res.status(400).json({ error: 'Format bulan tidak valid.' });
    }
    if (tahunNum !== null && (!Number.isInteger(tahunNum) || tahunNum < 2000 || tahunNum > 2100)) {
      return res.status(400).json({ error: 'Tahun periode harus antara 2000 sampai 2100.' });
    }
    if (propertiIdRaw && !isUuid(propertiIdRaw)) {
      return res.status(400).json({ error: 'Format properti_id tidak valid.' });
    }

    const result = await withTransaction(async (client) => {
      const { org, defaultAkunKas, defaultJenisIuran } = await resolveDefaultOrg(client);
      if (!defaultAkunKas) {
        const err = new Error('Akun kas aktif tidak ditemukan.');
        err.status = 500;
        throw err;
      }

      let wargaId = null;
      let propertiId = null;
      let kodeWarga = 'EXTERNAL';
      let namaPembayar = namaPembayarRaw;

      if (idWargaRaw && idWargaRaw.toUpperCase() !== 'EXTERNAL') {
        const warga = await fetchWargaByIdOrCode(client, org.id, idWargaRaw);
        if (warga) {
          wargaId = warga.id;
          kodeWarga = warga.kode_warga;
          if (!namaPembayar) namaPembayar = warga.nama_lengkap;

          if (propertiIdRaw) {
            const propCheck = await client.query(
              `SELECT id FROM properti WHERE id = $1::uuid AND organisasi_id = $2 LIMIT 1`,
              [propertiIdRaw, org.id]
            );
            if (propCheck.rows.length === 0) {
              const err = new Error('Properti tidak ditemukan.');
              err.status = 404;
              throw err;
            }
            propertiId = propCheck.rows[0].id;
          } else if (warga.kartu_keluarga_id) {
            const propRes = await client.query(
              `SELECT pp.properti_id
               FROM penghuni_properti pp
               WHERE pp.kartu_keluarga_id = $1
               ORDER BY pp.aktif DESC, pp.tanggal_mulai DESC, pp.dibuat_pada DESC
               LIMIT 1`,
              [warga.kartu_keluarga_id]
            );
            propertiId = propRes.rows[0]?.properti_id || null;
          }
        }
      }

      const kodeTransaksi = generateTxCode('TX-I', tanggalBayar);
      const keterangan = `Pemasukan ${kategori} - ${namaPembayar || 'Umum'}`;

      const ins = await client.query(
        `INSERT INTO buku_kas (
           organisasi_id, akun_kas_id, warga_id, properti_id, kode_transaksi, jenis_transaksi,
           kategori, nama_pembayar, bulan_periode, tahun_periode, nominal,
           tanggal_transaksi, keterangan, dicatat_oleh
         )
         VALUES ($1, $2, $3, $4, $5, 'PEMASUKAN', $6, $7, $8::smallint, $9::smallint, $10, $11::date, $12, $13)
         RETURNING id, kode_transaksi, warga_id, properti_id, nama_pembayar, bulan_periode, tahun_periode, kategori, nominal, tanggal_transaksi`,
        [
          org.id,
          defaultAkunKas.id,
          wargaId,
          propertiId,
          kodeTransaksi,
          kategori,
          namaPembayar || 'Umum',
          bulanNum,
          tahunNum,
          jumlah,
          tanggalBayar,
          keterangan,
          req.user.id
        ]
      );

      const ringkasanKas = formatRingkasanForUser(
        await getRingkasanKas(client, org.id),
        org,
        defaultJenisIuran,
        req.user
      );
      const item = mapAdminIuranDto({
        ...ins.rows[0],
        kode_warga: kodeWarga,
        petugas: req.user.username
      });

      return { item, ringkasanKas };
    });

    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

function parseBulkCeklistIds(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) return null;
  const seen = new Set();
  const ids = [];
  for (const item of rawList) {
    if (typeof item !== 'string') return null;
    const trimmed = item.trim();
    if (!trimmed) return null;
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      ids.push(trimmed);
    }
  }
  if (ids.length === 0 || ids.length > 500) return null;
  return ids;
}

async function getTarifIuranForPeriod(client, defaultJenisIuran, tahunNum, bulanNum) {
  const tarifRes = await client.query(
    `SELECT g.tarif_iuran_id, g.nominal
     FROM fn_get_nominal_iuran($1::uuid, make_date($2::int, $3::int, 1)) g
     LIMIT 1`,
    [defaultJenisIuran.id, tahunNum, bulanNum]
  );
  const tarifIuranId = tarifRes.rows[0]?.tarif_iuran_id || null;
  const rawNominal = Number(tarifRes.rows[0]?.nominal ?? defaultJenisIuran.nominal_standar ?? 0);
  const nominal = Number.isFinite(rawNominal) && rawNominal > 0 ? rawNominal : 50000;
  return { tarifIuranId, nominal };
}

async function upsertTagihanTanpaKas(client, { org, defaultJenisIuran, warga, bulanNum, tahunNum, tarifInfo }) {
  const propRes = await client.query(
    `SELECT pp.properti_id
     FROM penghuni_properti pp
     WHERE pp.kartu_keluarga_id = $1
       AND pp.aktif = TRUE
     ORDER BY pp.tanggal_mulai DESC, pp.dibuat_pada DESC
     LIMIT 1`,
    [warga.kartu_keluarga_id]
  );
  const propertiId = propRes.rows[0]?.properti_id || null;

  const { tarifIuranId, nominal } =
    tarifInfo || (await getTarifIuranForPeriod(client, defaultJenisIuran, tahunNum, bulanNum));

  const existingTagihanRes = await client.query(
    `SELECT id
     FROM tagihan
     WHERE organisasi_id = $1
       AND jenis_iuran_id = $2
       AND kartu_keluarga_id = $3
       AND bulan_periode = $4::smallint
       AND tahun_periode = $5::smallint
       AND status <> 'DIBATALKAN'
     LIMIT 1
     FOR UPDATE`,
    [org.id, defaultJenisIuran.id, warga.kartu_keluarga_id, bulanNum, tahunNum]
  );

  let tRow;
  if (existingTagihanRes.rows.length > 0) {
    const updRes = await client.query(
      `UPDATE tagihan
       SET status = 'LUNAS',
           nominal = $1,
           tarif_iuran_id = COALESCE($2::uuid, tarif_iuran_id),
           properti_id = COALESCE(properti_id, $3::uuid)
       WHERE id = $4
       RETURNING id, bulan_periode, tahun_periode, nominal`,
      [nominal, tarifIuranId, propertiId, existingTagihanRes.rows[0].id]
    );
    tRow = updRes.rows[0];
  } else {
    const insTagihanRes = await client.query(
      `INSERT INTO tagihan (
         organisasi_id, jenis_iuran_id, tarif_iuran_id, properti_id, kartu_keluarga_id,
         bulan_periode, tahun_periode, nominal, jatuh_tempo, status
       )
       VALUES (
         $1, $2, $3, $4, $5,
         $6::smallint, $7::smallint, $8, make_date($7::int, $6::int, 10), 'LUNAS'
       )
       RETURNING id, bulan_periode, tahun_periode, nominal`,
      [
        org.id,
        defaultJenisIuran.id,
        tarifIuranId,
        propertiId,
        warga.kartu_keluarga_id,
        bulanNum,
        tahunNum,
        nominal
      ]
    );
    tRow = insTagihanRes.rows[0];
  }

  return {
    tRow,
    dto: mapCeklistTanpaKasDto({
      id_tagihan: tRow.id,
      warga_id: warga.id,
      kode_warga: warga.kode_warga,
      bulan_periode: tRow.bulan_periode,
      tahun_periode: tRow.tahun_periode,
      nominal: tRow.nominal
    })
  };
}

router.post('/iuran/ceklist', async (req, res, next) => {
  try {
    const idWargaRaw = String(req.body?.id_warga || '').trim();
    const bulanNum = bulanToNumber(req.body?.bulan);
    const tahunNum = Number(req.body?.tahun);
    const tanggalBayar = String(req.body?.tanggal_bayar || todayIso()).trim();
    const tanpaKas = Boolean(req.body?.tanpa_kas);

    if (!idWargaRaw || !bulanNum || !Number.isInteger(tahunNum) || tahunNum < 2000 || tahunNum > 2100) {
      return res.status(400).json({
        error: 'id_warga, bulan (Januari-Desember / 1-12), dan tahun (2000-2100) wajib diisi.'
      });
    }

    const result = await withTransaction(async (client) => {
      const { org, defaultAkunKas, defaultJenisIuran } = await resolveDefaultOrg(client);
      if (!defaultAkunKas || !defaultJenisIuran) {
        const err = new Error('Akun kas atau jenis iuran default belum tersedia di database.');
        err.status = 500;
        throw err;
      }

      const warga = await fetchWargaByIdOrCode(client, org.id, idWargaRaw);
      if (!warga) {
        const err = new Error('Data warga tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      if (tanpaKas) {
        if (!warga.kartu_keluarga_id) {
          const err = new Error('Warga tidak memiliki Kartu Keluarga aktif.');
          err.status = 400;
          throw err;
        }

        const kategoriIuran = defaultJenisIuran.nama_iuran || 'Iuran Bulanan';
        const existingKasRes = await client.query(
          `SELECT id
           FROM buku_kas
           WHERE organisasi_id = $1
             AND warga_id = $2
             AND jenis_transaksi = 'PEMASUKAN'
             AND kategori = $3
             AND bulan_periode = $4::smallint
             AND tahun_periode = $5::smallint
           LIMIT 1`,
          [org.id, warga.id, kategoriIuran, bulanNum, tahunNum]
        );
        if (existingKasRes.rows.length > 0) {
          const err = new Error('Warga sudah tercatat lunas (kas) pada periode tersebut.');
          err.status = 409;
          throw err;
        }

        const { tRow, dto } = await upsertTagihanTanpaKas(client, {
          org,
          defaultJenisIuran,
          warga,
          bulanNum,
          tahunNum
        });

        const ringkasanKas = formatRingkasanForUser(
          await getRingkasanKas(client, org.id),
          org,
          defaultJenisIuran,
          req.user
        );

        return {
          item: null,
          ceklistTanpaKasItem: dto,
          tanpa_kas: true,
          tarif_nominal: Number(tRow.nominal),
          ringkasanKas
        };
      }

      // Panggil fungsi PostgreSQL fn_ceklist_bayar_iuran secara langsung & atomik
      const fnRes = await client.query(
        `SELECT * FROM fn_ceklist_bayar_iuran(
           $1::uuid,
           $2::uuid,
           $3::uuid,
           $4::uuid,
           $5::smallint,
           $6::smallint,
           $7::date,
           $8::uuid,
           $9::varchar
         )`,
        [
          org.id,
          warga.id,
          defaultJenisIuran.id,
          defaultAkunKas.id,
          bulanNum,
          tahunNum,
          tanggalBayar,
          req.user.id,
          req.user.username
        ]
      );

      const fnRow = fnRes.rows[0];
      const bkRes = await client.query(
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
           COALESCE(u.username, $2) AS petugas
         FROM buku_kas bk
         LEFT JOIN warga w ON w.id = bk.warga_id
         LEFT JOIN pengguna u ON u.id = bk.dicatat_oleh
         WHERE bk.id = $1`,
        [fnRow.buku_kas_id, req.user.username]
      );

      const ringkasanKas = formatRingkasanForUser(
        await getRingkasanKas(client, org.id),
        org,
        defaultJenisIuran,
        req.user
      );
      return {
        item: mapAdminIuranDto(bkRes.rows[0]),
        ceklistTanpaKasItem: null,
        tanpa_kas: false,
        tarif_nominal: Number(fnRow.nominal),
        ringkasanKas
      };
    });

    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

router.delete('/iuran/ceklist', async (req, res, next) => {
  try {
    const src = req.body && Object.keys(req.body).length > 0 ? req.body : req.query;
    const idWargaRaw = String(src?.id_warga || '').trim();
    const bulanNum = bulanToNumber(src?.bulan);
    const tahunNum = Number(src?.tahun);

    if (!idWargaRaw || !bulanNum || !Number.isInteger(tahunNum)) {
      return res.status(400).json({ error: 'id_warga, bulan, dan tahun wajib diisi.' });
    }

    const result = await withTransaction(async (client) => {
      const { org, defaultJenisIuran } = await resolveDefaultOrg(client);
      const warga = await fetchWargaByIdOrCode(client, org.id, idWargaRaw);
      if (!warga) {
        const err = new Error('Data warga tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      const kategoriIuran = defaultJenisIuran?.nama_iuran || 'Iuran Bulanan';

      const delRes = await client.query(
        `DELETE FROM buku_kas
         WHERE organisasi_id = $1
           AND warga_id = $2
           AND jenis_transaksi = 'PEMASUKAN'
           AND kategori = $3
           AND bulan_periode = $4::smallint
           AND tahun_periode = $5::smallint
         RETURNING id, tagihan_id`,
        [org.id, warga.id, kategoriIuran, bulanNum, tahunNum]
      );

      let tagihanCancelCount = 0;

      const tagihanIds = delRes.rows.map((r) => r.tagihan_id).filter(Boolean);
      if (tagihanIds.length > 0) {
        const cancelByIdsRes = await client.query(
          `UPDATE tagihan
           SET status = 'DIBATALKAN'
           WHERE id = ANY($1::uuid[])
             AND status <> 'DIBATALKAN'
           RETURNING id`,
          [tagihanIds]
        );
        tagihanCancelCount += cancelByIdsRes.rowCount;
      }

      if (defaultJenisIuran && warga.kartu_keluarga_id) {
        const cancelByPeriodRes = await client.query(
          `UPDATE tagihan
           SET status = 'DIBATALKAN'
           WHERE organisasi_id = $1
             AND jenis_iuran_id = $2
             AND kartu_keluarga_id = $3
             AND bulan_periode = $4::smallint
             AND tahun_periode = $5::smallint
             AND status <> 'DIBATALKAN'
           RETURNING id`,
          [org.id, defaultJenisIuran.id, warga.kartu_keluarga_id, bulanNum, tahunNum]
        );
        tagihanCancelCount += cancelByPeriodRes.rowCount;
      }

      if (delRes.rowCount === 0 && tagihanCancelCount === 0) {
        const err = new Error('Data pembayaran ceklist iuran untuk periode tersebut tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      const ringkasanKas = formatRingkasanForUser(
        await getRingkasanKas(client, org.id),
        org,
        defaultJenisIuran,
        req.user
      );
      return { deleted: true, hadKas: delRes.rowCount > 0, ringkasanKas };
    });

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/iuran/ceklist/bulk', async (req, res, next) => {
  try {
    const idWargaList = parseBulkCeklistIds(req.body?.id_warga_list);
    const bulanNum = bulanToNumber(req.body?.bulan);
    const tahunNum = Number(req.body?.tahun);
    const tanggalBayar = String(req.body?.tanggal_bayar || todayIso()).trim();
    const tanpaKas = Boolean(req.body?.tanpa_kas);

    if (
      !idWargaList ||
      !bulanNum ||
      !Number.isInteger(tahunNum) ||
      tahunNum < 2000 ||
      tahunNum > 2100
    ) {
      return res.status(400).json({
        error:
          'id_warga_list (array non-kosong maks. 500), bulan (Januari-Desember / 1-12), dan tahun (2000-2100) wajib diisi.'
      });
    }

    const result = await withTransaction(async (client) => {
      const { org, defaultAkunKas, defaultJenisIuran } = await resolveDefaultOrg(client);
      if (!defaultAkunKas || !defaultJenisIuran) {
        const err = new Error('Akun kas atau jenis iuran default belum tersedia di database.');
        err.status = 500;
        throw err;
      }

      const kategoriIuran = defaultJenisIuran.nama_iuran || 'Iuran Bulanan';
      const tarifInfo = tanpaKas
        ? await getTarifIuranForPeriod(client, defaultJenisIuran, tahunNum, bulanNum)
        : null;

      const items = [];
      const ceklistTanpaKasItems = [];
      let processedCount = 0;
      let skippedCount = 0;

      for (const idWarga of idWargaList) {
        const warga = await fetchWargaByIdOrCode(client, org.id, idWarga);
        if (!warga) {
          const err = new Error(`Data warga (${idWarga}) tidak ditemukan.`);
          err.status = 404;
          throw err;
        }

        const existingKasRes = await client.query(
          `SELECT id
           FROM buku_kas
           WHERE organisasi_id = $1
             AND warga_id = $2
             AND jenis_transaksi = 'PEMASUKAN'
             AND kategori = $3
             AND bulan_periode = $4::smallint
             AND tahun_periode = $5::smallint
           LIMIT 1`,
          [org.id, warga.id, kategoriIuran, bulanNum, tahunNum]
        );
        if (existingKasRes.rows.length > 0) {
          skippedCount += 1;
          continue;
        }

        if (warga.kartu_keluarga_id) {
          const existingLunasRes = await client.query(
            `SELECT id
             FROM tagihan
             WHERE organisasi_id = $1
               AND jenis_iuran_id = $2
               AND kartu_keluarga_id = $3
               AND bulan_periode = $4::smallint
               AND tahun_periode = $5::smallint
               AND status = 'LUNAS'
             LIMIT 1`,
            [org.id, defaultJenisIuran.id, warga.kartu_keluarga_id, bulanNum, tahunNum]
          );
          if (existingLunasRes.rows.length > 0) {
            skippedCount += 1;
            continue;
          }
        }

        if (tanpaKas) {
          if (!warga.kartu_keluarga_id) {
            const err = new Error(`Warga (${idWarga}) tidak memiliki Kartu Keluarga aktif.`);
            err.status = 400;
            throw err;
          }
          const { dto } = await upsertTagihanTanpaKas(client, {
            org,
            defaultJenisIuran,
            warga,
            bulanNum,
            tahunNum,
            tarifInfo
          });
          ceklistTanpaKasItems.push(dto);
          processedCount += 1;
        } else {
          const fnRes = await client.query(
            `SELECT * FROM fn_ceklist_bayar_iuran(
               $1::uuid,
               $2::uuid,
               $3::uuid,
               $4::uuid,
               $5::smallint,
               $6::smallint,
               $7::date,
               $8::uuid,
               $9::varchar
             )`,
            [
              org.id,
              warga.id,
              defaultJenisIuran.id,
              defaultAkunKas.id,
              bulanNum,
              tahunNum,
              tanggalBayar,
              req.user.id,
              req.user.username
            ]
          );

          const fnRow = fnRes.rows[0];
          const bkRes = await client.query(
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
               COALESCE(u.username, $2) AS petugas
             FROM buku_kas bk
             LEFT JOIN warga w ON w.id = bk.warga_id
             LEFT JOIN pengguna u ON u.id = bk.dicatat_oleh
             WHERE bk.id = $1`,
            [fnRow.buku_kas_id, req.user.username]
          );

          items.push(mapAdminIuranDto(bkRes.rows[0]));
          processedCount += 1;
        }
      }

      const ringkasanKas = formatRingkasanForUser(
        await getRingkasanKas(client, org.id),
        org,
        defaultJenisIuran,
        req.user
      );

      return {
        items,
        ceklistTanpaKasItems,
        tanpa_kas: tanpaKas,
        processed_count: processedCount,
        skipped_count: skippedCount,
        ringkasanKas
      };
    });

    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

router.delete('/iuran/ceklist/bulk', async (req, res, next) => {
  try {
    const hasBody = req.body && Object.keys(req.body).length > 0;
    const src = hasBody ? req.body : req.query;
    const rawIdList =
      !hasBody && typeof src?.id_warga_list === 'string'
        ? src.id_warga_list.split(',')
        : src?.id_warga_list;
    const idWargaList = parseBulkCeklistIds(rawIdList);
    const bulanNum = bulanToNumber(src?.bulan);
    const tahunNum = Number(src?.tahun);

    if (
      !idWargaList ||
      !bulanNum ||
      !Number.isInteger(tahunNum) ||
      tahunNum < 2000 ||
      tahunNum > 2100
    ) {
      return res.status(400).json({
        error:
          'id_warga_list (array non-kosong maks. 500), bulan (Januari-Desember / 1-12), dan tahun (2000-2100) wajib diisi.'
      });
    }

    const result = await withTransaction(async (client) => {
      const { org, defaultJenisIuran } = await resolveDefaultOrg(client);
      const uuidList = idWargaList.filter((id) => isUuid(id));
      const codeList = idWargaList.filter((id) => !isUuid(id));

      const wargaRes = await client.query(
        `SELECT id, kartu_keluarga_id
         FROM warga
         WHERE organisasi_id = $1
           AND (
             (cardinality($2::uuid[]) > 0 AND id = ANY($2::uuid[]))
             OR (cardinality($3::text[]) > 0 AND kode_warga = ANY($3::text[]))
           )`,
        [org.id, uuidList, codeList]
      );

      if (wargaRes.rows.length === 0) {
        const err = new Error('Data warga tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      const wargaIds = wargaRes.rows.map((r) => r.id);
      const kkIds = [...new Set(wargaRes.rows.map((r) => r.kartu_keluarga_id).filter(Boolean))];
      const kategoriIuran = defaultJenisIuran?.nama_iuran || 'Iuran Bulanan';

      const delRes = await client.query(
        `DELETE FROM buku_kas
         WHERE organisasi_id = $1
           AND warga_id = ANY($2::uuid[])
           AND jenis_transaksi = 'PEMASUKAN'
           AND kategori = $3
           AND bulan_periode = $4::smallint
           AND tahun_periode = $5::smallint
         RETURNING id, tagihan_id`,
        [org.id, wargaIds, kategoriIuran, bulanNum, tahunNum]
      );

      const tagihanIds = [...new Set(delRes.rows.map((r) => r.tagihan_id).filter(Boolean))];
      if (tagihanIds.length > 0) {
        await client.query(
          `UPDATE tagihan
           SET status = 'DIBATALKAN'
           WHERE id = ANY($1::uuid[])
             AND status <> 'DIBATALKAN'`,
          [tagihanIds]
        );
      }

      let remainingTagihanCancelCount = 0;
      if (defaultJenisIuran && kkIds.length > 0) {
        const cancelByPeriodRes = await client.query(
          `UPDATE tagihan
           SET status = 'DIBATALKAN'
           WHERE organisasi_id = $1
             AND jenis_iuran_id = $2
             AND kartu_keluarga_id = ANY($3::uuid[])
             AND bulan_periode = $4::smallint
             AND tahun_periode = $5::smallint
             AND status <> 'DIBATALKAN'
           RETURNING id`,
          [org.id, defaultJenisIuran.id, kkIds, bulanNum, tahunNum]
        );
        remainingTagihanCancelCount += cancelByPeriodRes.rowCount;
      }

      const ringkasanKas = formatRingkasanForUser(
        await getRingkasanKas(client, org.id),
        org,
        defaultJenisIuran,
        req.user
      );

      return {
        deleted_count: delRes.rowCount + remainingTagihanCancelCount,
        hadKas: delRes.rowCount > 0,
        ringkasanKas
      };
    });

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.delete('/iuran/:id', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const byUuid = isUuid(idParam);

    const result = await withTransaction(async (client) => {
      const { org, defaultJenisIuran } = await resolveDefaultOrg(client);
      const delSql = byUuid
        ? "DELETE FROM buku_kas WHERE organisasi_id = $1 AND jenis_transaksi = 'PEMASUKAN' AND id = $2::uuid RETURNING id, tagihan_id"
        : "DELETE FROM buku_kas WHERE organisasi_id = $1 AND jenis_transaksi = 'PEMASUKAN' AND kode_transaksi = $2 RETURNING id, tagihan_id";
      const del = await client.query(delSql, [org.id, idParam]);

      if (del.rowCount === 0) {
        const err = new Error('Transaksi pemasukan tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      const tagihanId = del.rows[0].tagihan_id;
      if (tagihanId) {
        await client.query(`UPDATE tagihan SET status = 'DIBATALKAN' WHERE id = $1`, [tagihanId]);
      }

      const ringkasanKas = formatRingkasanForUser(
        await getRingkasanKas(client, org.id),
        org,
        defaultJenisIuran,
        req.user
      );
      return { deleted: true, ringkasanKas };
    });

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/kas-keluar', async (req, res, next) => {
  try {
    const keperluan = String(req.body?.keperluan || '').trim();
    const kategori = String(req.body?.kategori || '').trim();
    const jumlah = Number(req.body?.jumlah);
    const tanggalKeluar = String(req.body?.tanggal_keluar || todayIso()).trim();

    if (!keperluan || !kategori || !Number.isFinite(jumlah) || jumlah <= 0) {
      return res.status(400).json({ error: 'Keperluan, kategori, dan nominal pengeluaran (> 0) wajib diisi.' });
    }

    const result = await withTransaction(async (client) => {
      const { org, defaultAkunKas, defaultJenisIuran } = await resolveDefaultOrg(client);
      if (!defaultAkunKas) {
        const err = new Error('Akun kas aktif tidak ditemukan.');
        err.status = 500;
        throw err;
      }

      const dtParts = tanggalKeluar.split('-');
      const tahunPeriode = dtParts[0] ? Number(dtParts[0]) : null;
      const bulanPeriode = dtParts[1] ? Number(dtParts[1]) : null;
      const kodeTransaksi = generateTxCode('TX-K', tanggalKeluar);

      const ins = await client.query(
        `INSERT INTO buku_kas (
           organisasi_id, akun_kas_id, kode_transaksi, jenis_transaksi,
           kategori, bulan_periode, tahun_periode, nominal,
           tanggal_transaksi, keterangan, dicatat_oleh
         )
         VALUES ($1, $2, $3, 'PENGELUARAN', $4, $5::smallint, $6::smallint, $7, $8::date, $9, $10)
         RETURNING id, kode_transaksi, keterangan, kategori, nominal, tanggal_transaksi`,
        [
          org.id,
          defaultAkunKas.id,
          kodeTransaksi,
          kategori,
          bulanPeriode,
          tahunPeriode,
          jumlah,
          tanggalKeluar,
          keperluan,
          req.user.id
        ]
      );

      const ringkasanKas = formatRingkasanForUser(
        await getRingkasanKas(client, org.id),
        org,
        defaultJenisIuran,
        req.user
      );
      const item = mapAdminKasKeluarDto({
        ...ins.rows[0],
        petugas: req.user.username
      });

      return { item, ringkasanKas };
    });

    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

router.delete('/kas-keluar/:id', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const byUuid = isUuid(idParam);

    const result = await withTransaction(async (client) => {
      const { org, defaultJenisIuran } = await resolveDefaultOrg(client);
      const delSql = byUuid
        ? "DELETE FROM buku_kas WHERE organisasi_id = $1 AND jenis_transaksi = 'PENGELUARAN' AND id = $2::uuid RETURNING id"
        : "DELETE FROM buku_kas WHERE organisasi_id = $1 AND jenis_transaksi = 'PENGELUARAN' AND kode_transaksi = $2 RETURNING id";
      const del = await client.query(delSql, [org.id, idParam]);

      if (del.rowCount === 0) {
        const err = new Error('Transaksi pengeluaran tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      const ringkasanKas = formatRingkasanForUser(
        await getRingkasanKas(client, org.id),
        org,
        defaultJenisIuran,
        req.user
      );
      return { deleted: true, ringkasanKas };
    });

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// 3. MASTER TARIF IURAN (tarif_iuran)
// =============================================================================

router.get('/tarif-iuran', async (_req, res, next) => {
  try {
    const { org } = await resolveDefaultOrg();
    const rows = await query(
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
    );
    return res.json({ items: rows.rows.map(mapTarifIuranDto) });
  } catch (err) {
    return next(err);
  }
});

router.post('/tarif-iuran', async (req, res, next) => {
  try {
    const nominal = Number(req.body?.nominal);
    const berlakuMulai = String(req.body?.berlaku_mulai || '').trim();
    const berlakuSampai = req.body?.berlaku_sampai ? String(req.body.berlaku_sampai).trim() : null;
    const keterangan = req.body?.keterangan ? String(req.body.keterangan).trim() : null;

    if (!Number.isFinite(nominal) || nominal <= 0 || !berlakuMulai) {
      return res.status(400).json({ error: 'Nominal (> 0) dan tanggal berlaku_mulai wajib diisi.' });
    }
    if (berlakuSampai && berlakuSampai < berlakuMulai) {
      return res.status(400).json({ error: 'Tanggal berlaku_sampai tidak boleh lebih awal dari berlaku_mulai.' });
    }

    const { org, defaultJenisIuran } = await resolveDefaultOrg();
    const jenisIuranId = req.body?.jenis_iuran_id || defaultJenisIuran?.id;
    if (!jenisIuranId) {
      return res.status(500).json({ error: 'Jenis iuran default tidak ditemukan di database.' });
    }

    const ins = await query(
      `INSERT INTO tarif_iuran (
         organisasi_id, jenis_iuran_id, nominal, berlaku_mulai, berlaku_sampai, keterangan, aktif
       )
       VALUES ($1, $2, $3, $4::date, $5::date, $6, TRUE)
       RETURNING id, jenis_iuran_id, nominal, berlaku_mulai, berlaku_sampai, keterangan, aktif`,
      [org.id, jenisIuranId, nominal, berlakuMulai, berlakuSampai, keterangan]
    );

    return res.status(201).json({
      item: mapTarifIuranDto({
        ...ins.rows[0],
        nama_iuran: defaultJenisIuran?.nama_iuran || 'Iuran Bulanan'
      })
    });
  } catch (err) {
    if (err.code === 'P0001') {
      return res.status(409).json({ error: err.message });
    }
    return next(err);
  }
});

router.delete('/tarif-iuran/:id', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    if (!isUuid(idParam)) {
      return res.status(400).json({ error: 'ID tarif iuran tidak valid.' });
    }

    const { org } = await resolveDefaultOrg();
    const del = await query(
      `DELETE FROM tarif_iuran WHERE id = $1::uuid AND organisasi_id = $2 RETURNING id`,
      [idParam, org.id]
    );

    if (del.rowCount === 0) {
      return res.status(404).json({ error: 'Data tarif iuran tidak ditemukan.' });
    }
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// 4. ASET
// =============================================================================

router.post('/aset', async (req, res, next) => {
  try {
    const namaBarang = String(req.body?.nama_barang || '').trim();
    const kategori = String(req.body?.kategori || '').trim();
    const jumlahTotal = Number(req.body?.jumlah_total);
    const jumlahTersedia =
      req.body?.jumlah_tersedia !== undefined ? Number(req.body.jumlah_tersedia) : jumlahTotal;
    const kondisiDb = mapKondisiAsetToDb(req.body?.kondisi_fisik);
    const keteranganLokasi = req.body?.keterangan_lokasi
      ? String(req.body.keterangan_lokasi).trim()
      : null;

    if (!namaBarang || !kategori || !Number.isInteger(jumlahTotal) || jumlahTotal < 0) {
      return res.status(400).json({ error: 'Nama barang, kategori, dan jumlah total (>= 0) wajib diisi.' });
    }
    if (!Number.isInteger(jumlahTersedia) || jumlahTersedia < 0 || jumlahTersedia > jumlahTotal) {
      return res.status(400).json({ error: 'Jumlah tersedia harus antara 0 sampai jumlah total.' });
    }

    const created = await withTransaction(async (client) => {
      const { org } = await resolveDefaultOrg(client);
      const kodeAset = await generateNextKode(client, 'aset', 'AST', org.id, 3);
      const ins = await client.query(
        `INSERT INTO aset (
           organisasi_id, kode_aset, nama_barang, kategori,
           jumlah_total, jumlah_tersedia, kondisi_fisik, keterangan_lokasi
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, kode_aset, nama_barang, kategori, jumlah_total, jumlah_tersedia, kondisi_fisik, keterangan_lokasi`,
        [org.id, kodeAset, namaBarang, kategori, jumlahTotal, jumlahTersedia, kondisiDb, keteranganLokasi]
      );
      return mapAsetDto(ins.rows[0]);
    });

    return res.status(201).json({ item: created });
  } catch (err) {
    return next(err);
  }
});

router.delete('/aset/:id', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const byUuid = isUuid(idParam);
    const { org } = await resolveDefaultOrg();

    const delSql = byUuid
      ? 'DELETE FROM aset WHERE organisasi_id = $1 AND id = $2::uuid RETURNING id'
      : 'DELETE FROM aset WHERE organisasi_id = $1 AND kode_aset = $2 RETURNING id';
    const del = await query(delSql, [org.id, idParam]);

    if (del.rowCount === 0) {
      return res.status(404).json({ error: 'Data aset tidak ditemukan.' });
    }
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// 5. LAYANAN WARGA (SURAT & PENGADUAN)
// =============================================================================

router.patch('/layanan/surat/:id/status', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const byUuid = isUuid(idParam);
    const statusDb = mapStatusTiketToDb(req.body?.status);
    const noSurat = req.body?.no_surat !== undefined ? String(req.body.no_surat || '').trim() : undefined;

    if (!statusDb) {
      return res.status(400).json({ error: 'Status permohonan surat tidak valid.' });
    }

    const { org } = await resolveDefaultOrg();
    const updSql = byUuid
      ? `UPDATE pengajuan_surat
         SET status = $1,
             nomor_surat = COALESCE($2, nomor_surat),
             disetujui_oleh = CASE WHEN $1 = 'SELESAI' THEN $3::uuid ELSE disetujui_oleh END
         WHERE organisasi_id = $4 AND id = $5::uuid
         RETURNING id, kode_tiket, tanggal_pengajuan, jenis_layanan, nama_pemohon, no_wa, nik_no_rumah, nomor_surat, status`
      : `UPDATE pengajuan_surat
         SET status = $1,
             nomor_surat = COALESCE($2, nomor_surat),
             disetujui_oleh = CASE WHEN $1 = 'SELESAI' THEN $3::uuid ELSE disetujui_oleh END
         WHERE organisasi_id = $4 AND kode_tiket = $5
         RETURNING id, kode_tiket, tanggal_pengajuan, jenis_layanan, nama_pemohon, no_wa, nik_no_rumah, nomor_surat, status`;
    const upd = await query(updSql, [
      statusDb,
      noSurat === undefined ? null : noSurat || null,
      req.user.id,
      org.id,
      idParam
    ]);

    if (upd.rowCount === 0) {
      return res.status(404).json({ error: 'Tiket permohonan surat tidak ditemukan.' });
    }
    return res.json({ item: mapSuratDto(upd.rows[0]) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/layanan/pengaduan/:id/status', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const byUuid = isUuid(idParam);
    const statusDb = mapStatusTiketToDb(req.body?.status);

    if (!statusDb) {
      return res.status(400).json({ error: 'Status pengaduan tidak valid.' });
    }

    const { org } = await resolveDefaultOrg();
    const updSql = byUuid
      ? `UPDATE laporan_warga
         SET status = $1,
             ditangani_oleh = $2::uuid
         WHERE organisasi_id = $3 AND id = $4::uuid
         RETURNING id, kode_tiket, tanggal_laporan, kategori, nama_pelapor, no_wa, lokasi_kejadian, deskripsi, status`
      : `UPDATE laporan_warga
         SET status = $1,
             ditangani_oleh = $2::uuid
         WHERE organisasi_id = $3 AND kode_tiket = $4
         RETURNING id, kode_tiket, tanggal_laporan, kategori, nama_pelapor, no_wa, lokasi_kejadian, deskripsi, status`;
    const upd = await query(updSql, [statusDb, req.user.id, org.id, idParam]);

    if (upd.rowCount === 0) {
      return res.status(404).json({ error: 'Tiket pengaduan tidak ditemukan.' });
    }
    return res.json({ item: mapPengaduanDto(upd.rows[0]) });
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// 6. UMKM
// =============================================================================

router.post('/umkm', async (req, res, next) => {
  try {
    const namaPemilik = String(req.body?.nama_pemilik || '').trim();
    const namaUsaha = String(req.body?.nama_usaha || '').trim();
    const kategoriUsaha = String(req.body?.kategori_usaha || '').trim();
    const deskripsi = req.body?.deskripsi ? String(req.body.deskripsi).trim() : null;
    const noHp = req.body?.no_hp ? String(req.body.no_hp).trim() : null;
    const alamatLokasi = req.body?.alamat_lokasi ? String(req.body.alamat_lokasi).trim() : null;
    const statusDb = mapStatusUmkmToDb(req.body?.status);

    if (!namaPemilik || !namaUsaha || !kategoriUsaha) {
      return res.status(400).json({ error: 'Nama pemilik, nama usaha, dan kategori usaha wajib diisi.' });
    }

    const created = await withTransaction(async (client) => {
      const { org } = await resolveDefaultOrg(client);
      const kodeUmkm = await generateNextKode(client, 'umkm', 'UMKM', org.id, 3);
      const ins = await client.query(
        `INSERT INTO umkm (
           organisasi_id, kode_umkm, nama_pemilik, nama_usaha,
           kategori_usaha, deskripsi, no_hp, alamat_lokasi, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, kode_umkm, nama_pemilik, nama_usaha, kategori_usaha, deskripsi, no_hp, alamat_lokasi, status`,
        [org.id, kodeUmkm, namaPemilik, namaUsaha, kategoriUsaha, deskripsi, noHp, alamatLokasi, statusDb]
      );
      return mapUmkmDto(ins.rows[0]);
    });

    return res.status(201).json({ item: created });
  } catch (err) {
    return next(err);
  }
});

router.delete('/umkm/:id', async (req, res, next) => {
  try {
    const idParam = String(req.params.id || '').trim();
    const byUuid = isUuid(idParam);
    const { org } = await resolveDefaultOrg();

    const delSql = byUuid
      ? 'DELETE FROM umkm WHERE organisasi_id = $1 AND id = $2::uuid RETURNING id'
      : 'DELETE FROM umkm WHERE organisasi_id = $1 AND kode_umkm = $2 RETURNING id';
    const del = await query(delSql, [org.id, idParam]);

    if (del.rowCount === 0) {
      return res.status(404).json({ error: 'Data UMKM tidak ditemukan.' });
    }
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// 7. SETTINGS
// =============================================================================

const VISIBILITAS_KEYS = ['saldo_awal', 'pemasukan_iuran', 'kas_keluar', 'sisa_saldo_kas'];

function validateVisibilitasPayload(payload, { requireAtLeastOne = false } = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { error: 'Payload visibilitas_keuangan harus berupa objek JSON yang valid.' };
  }

  const patch = {};
  let providedCount = 0;

  for (const key of VISIBILITAS_KEYS) {
    if (Object.prototype.hasOwnProperty.call(payload, key) && payload[key] !== undefined) {
      if (typeof payload[key] !== 'boolean') {
        return { error: `Field '${key}' harus bernilai boolean (true/false).` };
      }
      patch[key] = payload[key];
      providedCount += 1;
    }
  }

  if (requireAtLeastOne && providedCount === 0) {
    return {
      error:
        'Minimal satu field visibilitas (saldo_awal, pemasukan_iuran, kas_keluar, sisa_saldo_kas) harus disertakan.'
    };
  }

  return { patch };
}

router.put('/settings', async (req, res, next) => {
  try {
    let visibilitasPatch = null;
    if (req.body?.visibilitas_keuangan !== undefined) {
      if (!isSuperAdminRole(req.user?.role)) {
        return res
          .status(403)
          .json({ error: 'Hanya Super Admin yang dapat mengubah pengaturan visibilitas keuangan.' });
      }
      const { patch, error } = validateVisibilitasPayload(req.body.visibilitas_keuangan, {
        requireAtLeastOne: false
      });
      if (error) {
        return res.status(400).json({ error });
      }
      visibilitasPatch = patch;
    }

    const result = await withTransaction(async (client) => {
      const { org, defaultJenisIuran } = await resolveDefaultOrg(client);
      const current = mapSettingsDto(org, defaultJenisIuran);

      const nextSettings = {
        rt_name: String(req.body?.rt_name ?? current.rt_name).trim() || current.rt_name,
        rt_sub: String(req.body?.rt_sub ?? current.rt_sub).trim(),
        hero_title: String(req.body?.hero_title ?? current.hero_title).trim(),
        hero_subtitle: String(req.body?.hero_subtitle ?? current.hero_subtitle).trim(),
        nominal_iuran: Number(req.body?.nominal_iuran ?? current.nominal_iuran),
        kategori_pemasukan: Array.isArray(req.body?.kategori_pemasukan)
          ? req.body.kategori_pemasukan
          : current.kategori_pemasukan,
        kategori_pengeluaran: Array.isArray(req.body?.kategori_pengeluaran)
          ? req.body.kategori_pengeluaran
          : current.kategori_pengeluaran,
        kategori_aset: Array.isArray(req.body?.kategori_aset)
          ? req.body.kategori_aset
          : current.kategori_aset,
        kategori_surat: Array.isArray(req.body?.kategori_surat)
          ? req.body.kategori_surat
          : current.kategori_surat,
        visibilitas_keuangan: visibilitasPatch
          ? normalizeVisibilitasKeuangan(visibilitasPatch, current.visibilitas_keuangan)
          : current.visibilitas_keuangan,
        setting_ui: current.setting_ui
      };

      if (!Number.isFinite(nextSettings.nominal_iuran) || nextSettings.nominal_iuran < 0) {
        const err = new Error('Nominal iuran harus berupa angka >= 0.');
        err.status = 400;
        throw err;
      }

      await client.query(
        `UPDATE organisasi
         SET nama = $1,
             pengaturan = COALESCE(pengaturan, '{}'::jsonb) || $2::jsonb
         WHERE id = $3`,
        [nextSettings.rt_name, JSON.stringify(nextSettings), org.id]
      );

      if (defaultJenisIuran) {
        await client.query(
          `UPDATE jenis_iuran SET nominal_standar = $1 WHERE id = $2`,
          [nextSettings.nominal_iuran, defaultJenisIuran.id]
        );
      }

      return nextSettings;
    });

    return res.json({ settings: result });
  } catch (err) {
    return next(err);
  }
});

router.patch('/settings/visibilitas-keuangan', requireSuperAdmin, async (req, res, next) => {
  try {
    const { patch, error } = validateVisibilitasPayload(req.body, { requireAtLeastOne: true });
    if (error) {
      return res.status(400).json({ error });
    }

    const result = await withTransaction(async (client) => {
      const { org, defaultJenisIuran } = await resolveDefaultOrg(client);
      const current = mapSettingsDto(org, defaultJenisIuran);
      const nextVisibilitas = normalizeVisibilitasKeuangan(patch, current.visibilitas_keuangan);
      const nextSettings = {
        ...current,
        visibilitas_keuangan: nextVisibilitas
      };

      await client.query(
        `UPDATE organisasi
         SET pengaturan = COALESCE(pengaturan, '{}'::jsonb) || $1::jsonb
         WHERE id = $2`,
        [JSON.stringify({ visibilitas_keuangan: nextVisibilitas }), org.id]
      );

      return nextSettings;
    });

    return res.json({ settings: result });
  } catch (err) {
    return next(err);
  }
});

const SETTING_UI_KEYS = ['visible_card_arus_kas', 'tampilkan_pengurus_ceklist'];

function validateSettingUiPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { error: 'Payload setting_ui harus berupa objek JSON yang valid.' };
  }

  const patch = {};
  let providedCount = 0;

  for (const key of SETTING_UI_KEYS) {
    if (Object.prototype.hasOwnProperty.call(payload, key) && payload[key] !== undefined) {
      if (typeof payload[key] !== 'boolean') {
        return { error: `Field '${key}' harus bernilai boolean (true/false).` };
      }
      patch[key] = payload[key];
      providedCount += 1;
    }
  }

  if (providedCount === 0) {
    return {
      error:
        'Minimal satu field setting_ui (visible_card_arus_kas, tampilkan_pengurus_ceklist) harus disertakan.'
    };
  }

  return { patch };
}

router.patch('/settings/ui', requireSuperAdmin, async (req, res, next) => {
  try {
    const { patch, error } = validateSettingUiPayload(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const nextSettingUi = await withTransaction(async (client) => {
      const { org, defaultJenisIuran } = await resolveDefaultOrg(client);
      const current = mapSettingsDto(org, defaultJenisIuran);
      const currentUi = normalizeSettingUi(current.setting_ui);
      const merged = normalizeSettingUi(patch, currentUi);

      await client.query(
        `UPDATE organisasi
         SET pengaturan = COALESCE(pengaturan, '{}'::jsonb) || jsonb_build_object('setting_ui', $1::jsonb)
         WHERE id = $2`,
        [JSON.stringify(merged), org.id]
      );

      return merged;
    });

    return res.json({ setting_ui: nextSettingUi });
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// 10. MASTER PROPERTI, GANTI PENGHUNI, KOSONGKAN RUMAH & RIWAYAT HUNIAN
// =============================================================================

router.get('/admin/properti', async (req, res, next) => {
  try {
    const statusRaw = String(req.query?.status || 'SEMUA').trim().toUpperCase();
    const blokFilter = String(req.query?.blok || '').trim().toUpperCase();
    const qFilter = String(req.query?.q || '').trim().toLowerCase();

    if (!VALID_PROPERTI_STATUS_FILTER.has(statusRaw)) {
      return res.status(400).json({
        error: 'Filter status tidak valid. Gunakan SEMUA, DIHUNI_PEMILIK, DISEWAKAN, KOSONG, atau FASUM.'
      });
    }

    const { org } = await resolveDefaultOrg();
    const propRes = await query(
      `SELECT *
       FROM v_ringkasan_properti_hunian
       WHERE organisasi_id = $1
       ORDER BY blok ASC NULLS LAST, nomor_rumah ASC`,
      [org.id]
    );

    const allProperti = propRes.rows.map(mapPropertiHunianDto);
    // Ringkasan demografi selalu dihitung dari seluruh properti aktif organisasi agar kartu metrik akurat
    const ringkasan_demografi = computeRingkasanDemografi(allProperti);

    const filtered = allProperti.filter((p) => {
      if (statusRaw !== 'SEMUA') {
        if (statusRaw === 'FASUM') {
          if (p.jenis_properti !== 'FASUM') return false;
        } else if (p.jenis_properti === 'FASUM' || p.status_hunian !== statusRaw) {
          return false;
        }
      }
      if (blokFilter && String(p.blok || '').toUpperCase() !== blokFilter) {
        return false;
      }
      if (qFilter) {
        const haystack = [
          p.nomor_rumah,
          p.blok,
          p.nama_kepala_keluarga,
          p.nomor_kk,
          p.id_warga,
          p.no_hp,
          p.catatan_kependudukan
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(qFilter)) return false;
      }
      return true;
    });

    return res.json({
      properti: filtered,
      ringkasan_demografi
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/properti/:id/ganti-penghuni', async (req, res, next) => {
  try {
    const propertiId = String(req.params.id || '').trim();
    if (!isUuid(propertiId)) {
      return res.status(400).json({ error: 'ID properti tidak valid.' });
    }

    const nama = String(req.body?.nama || '').trim();
    const noKkRaw = String(req.body?.no_kk || '').trim();
    const nik = normalizeOptionalValue(req.body?.nik);
    const noHp = normalizeOptionalValue(req.body?.no_hp);
    const jenisKelaminDb = mapGenderToDb(req.body?.jenis_kelamin);
    const jenisHubungan = normalizeJenisHubungan(req.body?.jenis_hubungan, 'PENYEWA');
    const tanggalMasuk = String(req.body?.tanggal_masuk || todayIso()).trim();
    const kategoriIuranDb = mapKategoriIuranToDb(req.body?.kategori_iuran);
    const rawKeteranganIuran = normalizeOptionalValue(req.body?.keterangan_iuran);
    const keteranganIuran = rawKeteranganIuran ? rawKeteranganIuran.slice(0, 120) : null;

    if (!nama) {
      return res.status(400).json({ error: 'Nama kepala keluarga wajib diisi.' });
    }
    if (!jenisHubungan) {
      return res.status(400).json({
        error: 'Jenis hubungan hunian tidak valid. Gunakan PEMILIK, PENYEWA, atau MENUMPANG.'
      });
    }
    if (!jenisKelaminDb) {
      return res.status(400).json({ error: 'Jenis kelamin tidak valid.' });
    }
    if (!isValidIsoDate(tanggalMasuk)) {
      return res.status(400).json({ error: 'Format tanggal_masuk harus YYYY-MM-DD yang valid.' });
    }
    if (noKkRaw.length > 20) {
      return res.status(400).json({ error: 'Nomor KK maksimal 20 karakter.' });
    }
    const lengthError = getWargaLengthError({ noRumah: '', nik, noHp });
    if (lengthError) {
      return res.status(400).json({ error: lengthError });
    }

    const { dataTambahan, error: demoError } = parseDemografiPayload(req.body, null);
    if (demoError) {
      return res.status(400).json({ error: demoError });
    }

    const statusTinggalDb = req.body?.status_tinggal
      ? mapTinggalToDb(req.body.status_tinggal)
      : jenisHubungan === 'PEMILIK'
        ? 'TETAP'
        : jenisHubungan === 'PENYEWA'
          ? 'KONTRAK'
          : 'DOMISILI';

    const result = await withTransaction(async (client) => {
      const { org } = await resolveDefaultOrg(client);

      const propRes = await client.query(
        `SELECT id, blok, nomor_rumah, jenis_properti, status_hunian
         FROM properti
         WHERE id = $1::uuid AND organisasi_id = $2 AND aktif = TRUE
         FOR UPDATE`,
        [propertiId, org.id]
      );
      if (propRes.rows.length === 0) {
        const err = new Error('Properti tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const prop = propRes.rows[0];
      if (prop.jenis_properti === 'FASUM') {
        const err = new Error('Properti Fasum tidak dapat memiliki penghuni.');
        err.status = 400;
        throw err;
      }

      const activeOccRes = await client.query(
        `SELECT id, kartu_keluarga_id
         FROM penghuni_properti
         WHERE properti_id = $1 AND aktif = TRUE
         FOR UPDATE`,
        [prop.id]
      );

      let archivedWargaCount = 0;
      if (activeOccRes.rows.length > 0) {
        const oldKkIds = [...new Set(activeOccRes.rows.map((r) => r.kartu_keluarga_id))];
        const archRes = await client.query(
          `UPDATE warga
           SET status_warga = 'PINDAH'
           WHERE organisasi_id = $1
             AND kartu_keluarga_id = ANY($2::uuid[])
             AND status_warga = 'AKTIF'`,
          [org.id, oldKkIds]
        );
        archivedWargaCount = archRes.rowCount || 0;

        await client.query(
          `UPDATE penghuni_properti
           SET aktif = FALSE,
               tanggal_selesai = GREATEST(tanggal_mulai, $2::date)
           WHERE properti_id = $1 AND aktif = TRUE`,
          [prop.id, tanggalMasuk]
        );
      }

      let cleanKk = noKkRaw;
      if (!cleanKk) {
        cleanKk = `KK-AUTO-${crypto.randomBytes(5).toString('hex').toUpperCase()}`.slice(0, 20);
      }
      const statusKependudukan = statusTinggalDb === 'TETAP' ? 'WARGA_TETAP' : 'DOMISILI';

      let kkId;
      if (noKkRaw) {
        const existingKk = await client.query(
          `SELECT id FROM kartu_keluarga WHERE organisasi_id = $1 AND nomor_kk = $2 LIMIT 1`,
          [org.id, cleanKk]
        );
        kkId = existingKk.rows[0]?.id;
      }
      if (!kkId) {
        const insKk = await client.query(
          `INSERT INTO kartu_keluarga (organisasi_id, nomor_kk, status_kependudukan, aktif)
           VALUES ($1, $2, $3, TRUE)
           RETURNING id`,
          [org.id, cleanKk, statusKependudukan]
        );
        kkId = insKk.rows[0].id;
      }

      const kodeWarga = await generateNextKode(client, 'warga', 'W', org.id, 3);
      const insWarga = await client.query(
        `INSERT INTO warga (
           organisasi_id, kartu_keluarga_id, kode_warga, nik, nama_lengkap,
           jenis_kelamin, hubungan_keluarga, nomor_hp, status_tinggal,
           status_warga, kategori_iuran, keterangan_iuran, data_tambahan
         )
         VALUES ($1, $2, $3, $4, $5, $6, 'KEPALA_KELUARGA', $7, $8, 'AKTIF', $9, $10, $11::jsonb)
         RETURNING id`,
        [
          org.id,
          kkId,
          kodeWarga,
          nik,
          nama,
          jenisKelaminDb,
          noHp,
          statusTinggalDb,
          kategoriIuranDb,
          keteranganIuran,
          JSON.stringify(dataTambahan)
        ]
      );

      await client.query(
        `INSERT INTO penghuni_properti (
           properti_id, kartu_keluarga_id, jenis_hubungan, tanggal_mulai, aktif
         )
         VALUES ($1, $2, $3, $4::date, TRUE)`,
        [prop.id, kkId, jenisHubungan, tanggalMasuk]
      );

      const nextStatusHunian = jenisHubungan === 'PEMILIK' ? 'DIHUNI_PEMILIK' : 'DISEWAKAN';
      await client.query(
        `UPDATE properti
         SET status_hunian = $1
         WHERE id = $2 AND organisasi_id = $3`,
        [nextStatusHunian, prop.id, org.id]
      );

      const [updatedPropRes, fullWarga] = await Promise.all([
        client.query(
          `SELECT *
           FROM v_ringkasan_properti_hunian
           WHERE organisasi_id = $1 AND properti_id = $2::uuid
           LIMIT 1`,
          [org.id, prop.id]
        ),
        fetchWargaByIdOrCode(client, org.id, insWarga.rows[0].id)
      ]);

      return {
        message: 'Penghuni berhasil diperbarui',
        properti: mapPropertiHunianDto(updatedPropRes.rows[0]),
        warga: mapWargaDto(fullWarga),
        archived_warga_count: archivedWargaCount
      };
    });

    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/properti/:id/kosongkan', async (req, res, next) => {
  try {
    const propertiId = String(req.params.id || '').trim();
    if (!isUuid(propertiId)) {
      return res.status(400).json({ error: 'ID properti tidak valid.' });
    }

    const tanggalKeluar = String(req.body?.tanggal_keluar || todayIso()).trim();
    if (!isValidIsoDate(tanggalKeluar)) {
      return res.status(400).json({ error: 'Format tanggal_keluar harus YYYY-MM-DD yang valid.' });
    }

    const result = await withTransaction(async (client) => {
      const { org } = await resolveDefaultOrg(client);

      const propRes = await client.query(
        `SELECT id, blok, nomor_rumah, jenis_properti, status_hunian
         FROM properti
         WHERE id = $1::uuid AND organisasi_id = $2 AND aktif = TRUE
         FOR UPDATE`,
        [propertiId, org.id]
      );
      if (propRes.rows.length === 0) {
        const err = new Error('Properti tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const prop = propRes.rows[0];
      if (prop.jenis_properti === 'FASUM') {
        const err = new Error('Properti Fasum tidak dapat dikosongkan.');
        err.status = 400;
        throw err;
      }

      const activeOccRes = await client.query(
        `SELECT id, kartu_keluarga_id
         FROM penghuni_properti
         WHERE properti_id = $1 AND aktif = TRUE
         FOR UPDATE`,
        [prop.id]
      );

      if (activeOccRes.rows.length === 0 && prop.status_hunian === 'KOSONG') {
        const err = new Error('Rumah sudah dalam status kosong.');
        err.status = 409;
        throw err;
      }

      let archivedWargaCount = 0;
      if (activeOccRes.rows.length > 0) {
        const oldKkIds = [...new Set(activeOccRes.rows.map((r) => r.kartu_keluarga_id))];
        const archRes = await client.query(
          `UPDATE warga
           SET status_warga = 'PINDAH'
           WHERE organisasi_id = $1
             AND kartu_keluarga_id = ANY($2::uuid[])
             AND status_warga = 'AKTIF'`,
          [org.id, oldKkIds]
        );
        archivedWargaCount = archRes.rowCount || 0;

        await client.query(
          `UPDATE penghuni_properti
           SET aktif = FALSE,
               tanggal_selesai = GREATEST(tanggal_mulai, $2::date)
           WHERE properti_id = $1 AND aktif = TRUE`,
          [prop.id, tanggalKeluar]
        );
      }

      await client.query(
        `UPDATE properti
         SET status_hunian = 'KOSONG'
         WHERE id = $1 AND organisasi_id = $2`,
        [prop.id, org.id]
      );

      const updatedPropRes = await client.query(
        `SELECT *
         FROM v_ringkasan_properti_hunian
         WHERE organisasi_id = $1 AND properti_id = $2::uuid
         LIMIT 1`,
        [org.id, prop.id]
      );

      return {
        message: 'Rumah berhasil dikosongkan',
        properti: mapPropertiHunianDto(updatedPropRes.rows[0]),
        archived_warga_count: archivedWargaCount
      };
    });

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/properti/:id/riwayat', async (req, res, next) => {
  try {
    const propertiId = String(req.params.id || '').trim();
    if (!isUuid(propertiId)) {
      return res.status(400).json({ error: 'ID properti tidak valid.' });
    }

    const { org } = await resolveDefaultOrg();
    const propRes = await query(
      `SELECT
         id AS properti_id,
         blok,
         nomor_rumah,
         jenis_properti,
         status_hunian
       FROM properti
       WHERE id = $1::uuid AND organisasi_id = $2
       LIMIT 1`,
      [propertiId, org.id]
    );
    if (propRes.rows.length === 0) {
      return res.status(404).json({ error: 'Properti tidak ditemukan.' });
    }

    const riwayatRes = await query(
      `SELECT
         pp.id AS penghuni_properti_id,
         pp.kartu_keluarga_id,
         kk.nomor_kk,
         pp.jenis_hubungan,
         pp.tanggal_mulai,
         pp.tanggal_selesai,
         pp.aktif,
         w.id AS warga_id,
         w.kode_warga,
         w.nama_lengkap AS nama_kepala_keluarga,
         w.nomor_hp,
         w.status_tinggal,
         w.status_warga,
         w.data_tambahan
       FROM penghuni_properti pp
       INNER JOIN kartu_keluarga kk ON kk.id = pp.kartu_keluarga_id
       LEFT JOIN LATERAL (
         SELECT
           w_inner.id,
           w_inner.kode_warga,
           w_inner.nama_lengkap,
           w_inner.nomor_hp,
           w_inner.status_tinggal,
           w_inner.status_warga,
           w_inner.data_tambahan
         FROM warga w_inner
         WHERE w_inner.kartu_keluarga_id = pp.kartu_keluarga_id
           AND w_inner.organisasi_id = $2
         ORDER BY
           (w_inner.hubungan_keluarga = 'KEPALA_KELUARGA') DESC,
           (w_inner.status_warga = 'AKTIF') DESC,
           w_inner.dibuat_pada ASC
         LIMIT 1
       ) w ON TRUE
       WHERE pp.properti_id = $1::uuid
       ORDER BY pp.aktif DESC, pp.tanggal_mulai DESC, pp.dibuat_pada DESC`,
      [propertiId, org.id]
    );

    const p = propRes.rows[0];
    return res.json({
      properti: {
        properti_id: p.properti_id,
        blok: p.blok || '',
        nomor_rumah: p.nomor_rumah || '',
        jenis_properti: p.jenis_properti || 'RUMAH_TINGGAL',
        status_hunian: p.status_hunian || 'KOSONG'
      },
      riwayat: riwayatRes.rows.map(mapRiwayatPenghuniDto)
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
