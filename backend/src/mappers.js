export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export const BULAN_LIST = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

export function bulanToName(num) {
  const n = Number(num);
  if (Number.isInteger(n) && n >= 1 && n <= 12) {
    return BULAN_LIST[n - 1];
  }
  return '';
}

export function bulanToNumber(input) {
  if (typeof input === 'number' && Number.isInteger(input) && input >= 1 && input <= 12) {
    return input;
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    const asNum = Number(trimmed);
    if (Number.isInteger(asNum) && asNum >= 1 && asNum <= 12) {
      return asNum;
    }
    const idx = BULAN_LIST.findIndex((b) => b.toLowerCase() === trimmed.toLowerCase());
    if (idx !== -1) return idx + 1;
  }
  return null;
}

export function formatDateOnly(val) {
  if (!val) return '';
  if (typeof val === 'string') {
    return val.slice(0, 10);
  }
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
}

// =============================================================================
// ENUM CONVERTERS (DB <-> UI)
// =============================================================================

const GENDER_DB_TO_UI = {
  LAKI_LAKI: 'Laki-laki',
  PEREMPUAN: 'Perempuan'
};

const GENDER_UI_TO_DB = {
  'laki-laki': 'LAKI_LAKI',
  laki_laki: 'LAKI_LAKI',
  l: 'LAKI_LAKI',
  perempuan: 'PEREMPUAN',
  p: 'PEREMPUAN'
};

export function mapGenderToUi(val) {
  return GENDER_DB_TO_UI[val] || 'Laki-laki';
}

export function mapGenderToDb(val) {
  if (!val) return 'LAKI_LAKI';
  const key = String(val).trim().toLowerCase();
  return GENDER_UI_TO_DB[key] || null;
}

const HUBUNGAN_DB_TO_UI = {
  KEPALA_KELUARGA: 'Kepala Keluarga',
  ISTRI: 'Istri',
  ANAK: 'Anak',
  ANGGOTA_KELUARGA: 'Anggota Keluarga',
  LAINNYA: 'Lainnya'
};

const HUBUNGAN_UI_TO_DB = {
  'kepala keluarga': 'KEPALA_KELUARGA',
  kepala_keluarga: 'KEPALA_KELUARGA',
  istri: 'ISTRI',
  anak: 'ANAK',
  'anggota keluarga': 'ANGGOTA_KELUARGA',
  anggota_keluarga: 'ANGGOTA_KELUARGA',
  lainnya: 'LAINNYA'
};

export function mapHubunganToUi(val) {
  return HUBUNGAN_DB_TO_UI[val] || 'Anggota Keluarga';
}

export function mapHubunganToDb(val) {
  if (!val) return 'ANGGOTA_KELUARGA';
  const key = String(val).trim().toLowerCase();
  return HUBUNGAN_UI_TO_DB[key] || 'ANGGOTA_KELUARGA';
}

const KAWIN_DB_TO_UI = {
  BELUM_MENIKAH: 'Belum Menikah',
  MENIKAH: 'Menikah',
  CERAI_HIDUP: 'Cerai Hidup',
  CERAI_MATI: 'Cerai Mati'
};

const KAWIN_UI_TO_DB = {
  'belum menikah': 'BELUM_MENIKAH',
  belum_menikah: 'BELUM_MENIKAH',
  menikah: 'MENIKAH',
  'cerai hidup': 'CERAI_HIDUP',
  cerai_hidup: 'CERAI_HIDUP',
  'cerai mati': 'CERAI_MATI',
  cerai_mati: 'CERAI_MATI'
};

export function mapKawinToUi(val) {
  return val ? KAWIN_DB_TO_UI[val] || val : '';
}

export function mapKawinToDb(val) {
  if (!val || !String(val).trim()) return null;
  const key = String(val).trim().toLowerCase();
  return KAWIN_UI_TO_DB[key] || null;
}

const TINGGAL_DB_TO_UI = {
  TETAP: 'Tetap',
  KONTRAK: 'Kontrak',
  KOST: 'Kost',
  DOMISILI: 'Domisili'
};

const TINGGAL_UI_TO_DB = {
  tetap: 'TETAP',
  kontrak: 'KONTRAK',
  kost: 'KOST',
  domisili: 'DOMISILI'
};

export function mapTinggalToUi(val) {
  return TINGGAL_DB_TO_UI[val] || 'Tetap';
}

export function mapTinggalToDb(val) {
  if (!val) return 'TETAP';
  const key = String(val).trim().toLowerCase();
  return TINGGAL_UI_TO_DB[key] || 'TETAP';
}

const STATUS_WARGA_DB_TO_UI = {
  AKTIF: 'Aktif',
  PINDAH: 'Pindah',
  MENINGGAL: 'Meninggal'
};

const STATUS_WARGA_UI_TO_DB = {
  aktif: 'AKTIF',
  pindah: 'PINDAH',
  meninggal: 'MENINGGAL'
};

export function mapStatusWargaToUi(val) {
  return STATUS_WARGA_DB_TO_UI[val] || 'Aktif';
}

export function mapStatusWargaToDb(val) {
  if (!val) return null;
  const key = String(val).trim().toLowerCase();
  return STATUS_WARGA_UI_TO_DB[key] || null;
}

const KATEGORI_IURAN_DB_TO_UI = {
  AKTIF: 'Aktif',
  PENGURUS: 'Pengurus',
  TIDAK_MAMPU: 'Tidak Mampu',
  KOSONG: 'Kosong'
};

const KATEGORI_IURAN_UI_TO_DB = {
  aktif: 'AKTIF',
  pengurus: 'PENGURUS',
  'tidak mampu': 'TIDAK_MAMPU',
  tidak_mampu: 'TIDAK_MAMPU',
  'tidak-mampu': 'TIDAK_MAMPU',
  kosong: 'KOSONG'
};

export function mapKategoriIuranToUi(val) {
  if (!val) return 'Aktif';
  const key = String(val).trim().toUpperCase();
  return KATEGORI_IURAN_DB_TO_UI[key] || 'Aktif';
}

export function mapKategoriIuranToDb(val) {
  if (!val) return 'AKTIF';
  const key = String(val).trim().toLowerCase();
  return KATEGORI_IURAN_UI_TO_DB[key] || 'AKTIF';
}

const KONDISI_ASET_DB_TO_UI = {
  BAIK: 'Baik',
  RUSAK_RINGAN: 'Rusak Ringan',
  RUSAK_BERAT: 'Rusak Berat',
  HILANG: 'Hilang'
};

const KONDISI_ASET_UI_TO_DB = {
  baik: 'BAIK',
  'rusak ringan': 'RUSAK_RINGAN',
  rusak_ringan: 'RUSAK_RINGAN',
  'rusak berat': 'RUSAK_BERAT',
  rusak_berat: 'RUSAK_BERAT',
  hilang: 'HILANG'
};

export function mapKondisiAsetToUi(val) {
  return KONDISI_ASET_DB_TO_UI[val] || 'Baik';
}

export function mapKondisiAsetToDb(val) {
  if (!val) return 'BAIK';
  const key = String(val).trim().toLowerCase();
  return KONDISI_ASET_UI_TO_DB[key] || 'BAIK';
}

const STATUS_TIKET_DB_TO_UI = {
  PENDING: 'Pending',
  DIPROSES: 'Diproses',
  SELESAI: 'Selesai',
  DITOLAK: 'Ditolak'
};

const STATUS_TIKET_UI_TO_DB = {
  pending: 'PENDING',
  diproses: 'DIPROSES',
  selesai: 'SELESAI',
  ditolak: 'DITOLAK'
};

export function mapStatusTiketToUi(val) {
  return STATUS_TIKET_DB_TO_UI[val] || 'Pending';
}

export function mapStatusTiketToDb(val) {
  if (!val) return null;
  const key = String(val).trim().toLowerCase();
  return STATUS_TIKET_UI_TO_DB[key] || null;
}

const STATUS_PINJAM_DB_TO_UI = {
  PENDING: 'Pending',
  DISETUJUI: 'Disetujui',
  DIPINJAM: 'Dipinjam',
  DIKEMBALIKAN: 'Dikembalikan',
  DITOLAK: 'Ditolak'
};

export function mapStatusPinjamToUi(val) {
  return STATUS_PINJAM_DB_TO_UI[val] || 'Pending';
}

const STATUS_UMKM_DB_TO_UI = {
  AKTIF: 'Aktif',
  NONAKTIF: 'Nonaktif'
};

const STATUS_UMKM_UI_TO_DB = {
  aktif: 'AKTIF',
  nonaktif: 'NONAKTIF'
};

export function mapStatusUmkmToUi(val) {
  return STATUS_UMKM_DB_TO_UI[val] || 'Aktif';
}

export function mapStatusUmkmToDb(val) {
  if (!val) return 'AKTIF';
  const key = String(val).trim().toLowerCase();
  return STATUS_UMKM_UI_TO_DB[key] || 'AKTIF';
}

const STATUS_AGENDA_DB_TO_UI = {
  AKAN_DATANG: 'Akan Datang',
  TERJADWAL: 'Terjadwal',
  BERLANGSUNG: 'Berlangsung',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan'
};

export function mapStatusAgendaToUi(val) {
  return STATUS_AGENDA_DB_TO_UI[val] || 'Terjadwal';
}

// =============================================================================
// ROW -> DTO MAPPERS
// =============================================================================

export const DEFAULT_VISIBILITAS_KEUANGAN = Object.freeze({
  saldo_awal: true,
  pemasukan_iuran: true,
  kas_keluar: true,
  sisa_saldo_kas: true
});

export const DEFAULT_SETTING_UI = Object.freeze({
  visible_card_arus_kas: true,
  tampilkan_pengurus_ceklist: false
});

export function normalizeSettingUi(raw, fallback = DEFAULT_SETTING_UI) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const fb = fallback && typeof fallback === 'object' && !Array.isArray(fallback)
    ? fallback
    : DEFAULT_SETTING_UI;

  return {
    visible_card_arus_kas:
      typeof src.visible_card_arus_kas === 'boolean'
        ? src.visible_card_arus_kas
        : typeof fb.visible_card_arus_kas === 'boolean'
          ? fb.visible_card_arus_kas
          : DEFAULT_SETTING_UI.visible_card_arus_kas,
    tampilkan_pengurus_ceklist:
      typeof src.tampilkan_pengurus_ceklist === 'boolean'
        ? src.tampilkan_pengurus_ceklist
        : typeof fb.tampilkan_pengurus_ceklist === 'boolean'
          ? fb.tampilkan_pengurus_ceklist
          : DEFAULT_SETTING_UI.tampilkan_pengurus_ceklist
  };
}

export function normalizeVisibilitasKeuangan(raw, fallback = DEFAULT_VISIBILITAS_KEUANGAN) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const fb = fallback && typeof fallback === 'object' && !Array.isArray(fallback)
    ? fallback
    : DEFAULT_VISIBILITAS_KEUANGAN;

  return {
    saldo_awal:
      typeof src.saldo_awal === 'boolean'
        ? src.saldo_awal
        : typeof fb.saldo_awal === 'boolean'
          ? fb.saldo_awal
          : true,
    pemasukan_iuran:
      typeof src.pemasukan_iuran === 'boolean'
        ? src.pemasukan_iuran
        : typeof fb.pemasukan_iuran === 'boolean'
          ? fb.pemasukan_iuran
          : true,
    kas_keluar:
      typeof src.kas_keluar === 'boolean'
        ? src.kas_keluar
        : typeof fb.kas_keluar === 'boolean'
          ? fb.kas_keluar
          : true,
    sisa_saldo_kas:
      typeof src.sisa_saldo_kas === 'boolean'
        ? src.sisa_saldo_kas
        : typeof fb.sisa_saldo_kas === 'boolean'
          ? fb.sisa_saldo_kas
          : true
  };
}

export function redactRingkasanKas(ringkasanKas, visibilitas) {
  if (!ringkasanKas) return ringkasanKas;
  const vis = visibilitas || {};
  return {
    ...ringkasanKas,
    saldo_awal: vis.saldo_awal ? ringkasanKas.saldo_awal : null,
    total_pemasukan: vis.pemasukan_iuran ? ringkasanKas.total_pemasukan : null,
    total_pengeluaran: vis.kas_keluar ? ringkasanKas.total_pengeluaran : null,
    saldo_berjalan: vis.sisa_saldo_kas ? ringkasanKas.saldo_berjalan : null
  };
}

export function mapCeklistTanpaKasDto(row) {
  return {
    id_tagihan: row.id_tagihan,
    id_warga: row.kode_warga || row.warga_id,
    warga_uuid: row.warga_id,
    bulan: bulanToName(row.bulan_periode),
    tahun: Number(row.tahun_periode),
    nominal: Number(row.nominal || 0)
  };
}

export function mapSettingsDto(org, defaultJenisIuran) {
  const cfg = org?.pengaturan && typeof org.pengaturan === 'object' ? org.pengaturan : {};
  return {
    rt_name: cfg.rt_name || org?.nama || 'RT 01 / RW 02',
    rt_sub: cfg.rt_sub || 'Kebersamaan Membangun Lingkungan',
    hero_title: cfg.hero_title || 'Bersama Warga, Membangun Lingkungan yang Nyaman dan Harmonis',
    hero_subtitle:
      cfg.hero_subtitle ||
      'Platform digital untuk memudahkan komunikasi, informasi, dan pelayanan di lingkungan rukun tetangga dan rukun warga.',
    nominal_iuran: Number(cfg.nominal_iuran ?? defaultJenisIuran?.nominal_standar ?? 50000),
    kategori_pemasukan: Array.isArray(cfg.kategori_pemasukan)
      ? cfg.kategori_pemasukan
      : ['Iuran Bulanan', 'Sumbangan', 'Lain-lain'],
    kategori_pengeluaran: Array.isArray(cfg.kategori_pengeluaran)
      ? cfg.kategori_pengeluaran
      : ['Kebersihan', 'Keamanan', 'Sosial', 'Operasional', 'Lain-lain'],
    kategori_aset: Array.isArray(cfg.kategori_aset)
      ? cfg.kategori_aset
      : ['Peralatan', 'Perlengkapan Acara', 'Alat Kebersihan', 'Lain-lain'],
    kategori_surat: Array.isArray(cfg.kategori_surat)
      ? cfg.kategori_surat
      : [
          'Pembuatan KTP',
          'Pembuatan KK',
          'Surat Keterangan Domisili',
          'Surat Keterangan Usaha',
          'Lainnya'
        ],
    visibilitas_keuangan: normalizeVisibilitasKeuangan(cfg.visibilitas_keuangan),
    setting_ui: normalizeSettingUi(cfg.setting_ui)
  };
}

function toNonNegativeInt(val) {
  const n = Number(val);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

export function parseDemografiData(dataTambahan) {
  const src =
    dataTambahan && typeof dataTambahan === 'object' && !Array.isArray(dataTambahan)
      ? dataTambahan
      : {};
  const pria = toNonNegativeInt(src.pria);
  const wanita = toNonNegativeInt(src.wanita);
  const anak_l = toNonNegativeInt(src.anak_l);
  const anak_p = toNonNegativeInt(src.anak_p);
  const sum = pria + wanita + anak_l + anak_p;
  const jumlah_jiwa = sum > 0 ? sum : toNonNegativeInt(src.jumlah_jiwa);
  const catatan_kependudukan =
    typeof src.catatan_kependudukan === 'string' ? src.catatan_kependudukan : '';

  return {
    pria,
    wanita,
    anak_l,
    anak_p,
    jumlah_jiwa,
    catatan_kependudukan
  };
}

export const buildDemografiFromDataTambahan = parseDemografiData;

export function mapWargaDto(row) {
  const kategoriIuranUi = mapKategoriIuranToUi(row.kategori_iuran);
  const demo = parseDemografiData(row.data_tambahan);
  return {
    id: row.id,
    id_warga: row.kode_warga,
    properti_id: row.properti_id || null,
    no_kk: row.nomor_kk || '',
    nik: row.nik || '',
    nama: row.nama_lengkap,
    no_rumah: row.nomor_rumah || '',
    jenis_kelamin: mapGenderToUi(row.jenis_kelamin),
    agama: row.agama || '',
    tanggal_lahir: formatDateOnly(row.tanggal_lahir),
    status_tinggal: mapTinggalToUi(row.status_tinggal),
    status_pernikahan: mapKawinToUi(row.status_perkawinan),
    posisi_keluarga: mapHubunganToUi(row.hubungan_keluarga),
    no_hp: row.nomor_hp || '',
    status_warga: mapStatusWargaToUi(row.status_warga),
    kategori_iuran: kategoriIuranUi,
    keterangan_iuran: row.keterangan_iuran || '',
    wajib_iuran: kategoriIuranUi === 'Aktif',
    pria: demo.pria,
    wanita: demo.wanita,
    anak_l: demo.anak_l,
    anak_p: demo.anak_p,
    jumlah_jiwa: demo.jumlah_jiwa,
    catatan_kependudukan: demo.catatan_kependudukan
  };
}

export function mapPropertiHunianDto(row) {
  const demo = parseDemografiData(row.data_tambahan);
  const hasWarga = Boolean(row.warga_id);
  return {
    properti_id: row.properti_id,
    blok: row.blok || '',
    nomor_rumah: row.nomor_rumah || '',
    jenis_properti: row.jenis_properti || 'RUMAH_TINGGAL',
    status_hunian: row.status_hunian || 'KOSONG',
    atribut_tambahan:
      row.atribut_tambahan &&
      typeof row.atribut_tambahan === 'object' &&
      !Array.isArray(row.atribut_tambahan)
        ? row.atribut_tambahan
        : {},
    penghuni_properti_id: row.penghuni_properti_id || null,
    jenis_hubungan: row.jenis_hubungan || null,
    tanggal_mulai_huni: formatDateOnly(row.tanggal_mulai_huni),
    kartu_keluarga_id: row.kartu_keluarga_id || null,
    nomor_kk: row.nomor_kk || '',
    warga_id: row.warga_id || null,
    id_warga: row.kode_warga || '',
    nama_kepala_keluarga: row.nama_kepala_keluarga || '',
    jenis_kelamin: hasWarga && row.jenis_kelamin ? mapGenderToUi(row.jenis_kelamin) : '',
    no_hp: row.nomor_hp || '',
    status_tinggal: hasWarga && row.status_tinggal ? mapTinggalToUi(row.status_tinggal) : '',
    status_warga: hasWarga && row.status_warga ? mapStatusWargaToUi(row.status_warga) : '',
    kategori_iuran: hasWarga && row.kategori_iuran ? mapKategoriIuranToUi(row.kategori_iuran) : '',
    keterangan_iuran: row.keterangan_iuran || '',
    pria: demo.pria,
    wanita: demo.wanita,
    anak_l: demo.anak_l,
    anak_p: demo.anak_p,
    jumlah_jiwa: demo.jumlah_jiwa,
    catatan_kependudukan: demo.catatan_kependudukan,
    jumlah_riwayat_penghuni: Number(row.jumlah_riwayat_penghuni || 0)
  };
}

export function computeRingkasanDemografi(propertiRows) {
  const rows = Array.isArray(propertiRows) ? propertiRows : [];
  const summary = {
    total_properti: rows.length,
    total_rumah: 0,
    total_fasum: 0,
    kk_aktif: 0,
    dihuni_pemilik: 0,
    disewakan: 0,
    kosong: 0,
    total_jiwa: 0,
    total_pria: 0,
    total_wanita: 0,
    total_anak_l: 0,
    total_anak_p: 0
  };

  for (const row of rows) {
    const isFasum = row.jenis_properti === 'FASUM';
    if (isFasum) {
      summary.total_fasum += 1;
    } else {
      summary.total_rumah += 1;
      if (row.status_hunian === 'DIHUNI_PEMILIK') {
        summary.dihuni_pemilik += 1;
      } else if (row.status_hunian === 'DISEWAKAN') {
        summary.disewakan += 1;
      } else if (row.status_hunian === 'KOSONG') {
        summary.kosong += 1;
      }
      if (row.kartu_keluarga_id) {
        summary.kk_aktif += 1;
      }
    }

    const demo =
      typeof row.jumlah_jiwa === 'number'
        ? {
            pria: toNonNegativeInt(row.pria),
            wanita: toNonNegativeInt(row.wanita),
            anak_l: toNonNegativeInt(row.anak_l),
            anak_p: toNonNegativeInt(row.anak_p),
            jumlah_jiwa: toNonNegativeInt(row.jumlah_jiwa)
          }
        : parseDemografiData(row.data_tambahan);

    summary.total_jiwa += demo.jumlah_jiwa;
    summary.total_pria += demo.pria;
    summary.total_wanita += demo.wanita;
    summary.total_anak_l += demo.anak_l;
    summary.total_anak_p += demo.anak_p;
  }

  return summary;
}

export function mapRiwayatPenghuniDto(row) {
  const demo = parseDemografiData(row.data_tambahan);
  const hasWarga = Boolean(row.warga_id);
  return {
    penghuni_properti_id: row.penghuni_properti_id,
    kartu_keluarga_id: row.kartu_keluarga_id,
    nomor_kk: row.nomor_kk || '',
    jenis_hubungan: row.jenis_hubungan || 'PEMILIK',
    tanggal_mulai: formatDateOnly(row.tanggal_mulai),
    tanggal_selesai: row.tanggal_selesai ? formatDateOnly(row.tanggal_selesai) : null,
    aktif: Boolean(row.aktif),
    warga_id: row.warga_id || null,
    id_warga: row.kode_warga || '',
    nama_kepala_keluarga: row.nama_kepala_keluarga || '',
    no_hp: row.nomor_hp || '',
    status_tinggal: hasWarga && row.status_tinggal ? mapTinggalToUi(row.status_tinggal) : '',
    status_warga: hasWarga && row.status_warga ? mapStatusWargaToUi(row.status_warga) : '',
    pria: demo.pria,
    wanita: demo.wanita,
    anak_l: demo.anak_l,
    anak_p: demo.anak_p,
    jumlah_jiwa: demo.jumlah_jiwa,
    catatan_kependudukan: demo.catatan_kependudukan
  };
}

export function mapPublicIuranDto(row) {
  return {
    id_iuran: row.kode_transaksi,
    jumlah: Number(row.nominal),
    kategori: row.kategori,
    bulan: bulanToName(row.bulan_periode),
    tahun: row.tahun_periode ? Number(row.tahun_periode) : null,
    tanggal_bayar: formatDateOnly(row.tanggal_transaksi)
  };
}

export function mapAdminIuranDto(row) {
  return {
    id: row.id,
    id_iuran: row.kode_transaksi,
    id_warga: row.kode_warga || 'EXTERNAL',
    warga_id: row.warga_id || null,
    nama_pembayar: row.nama_pembayar || row.nama_warga || '',
    bulan: bulanToName(row.bulan_periode),
    tahun: row.tahun_periode ? Number(row.tahun_periode) : null,
    kategori: row.kategori,
    jumlah: Number(row.nominal),
    tanggal_bayar: formatDateOnly(row.tanggal_transaksi),
    petugas: row.petugas || 'admin'
  };
}

export function mapPublicKasKeluarDto(row) {
  return {
    id_keluar: row.kode_transaksi,
    keperluan: row.keterangan || '',
    kategori: row.kategori,
    jumlah: Number(row.nominal),
    tanggal_keluar: formatDateOnly(row.tanggal_transaksi)
  };
}

export function mapAdminKasKeluarDto(row) {
  return {
    id: row.id,
    id_keluar: row.kode_transaksi,
    keperluan: row.keterangan || '',
    kategori: row.kategori,
    jumlah: Number(row.nominal),
    tanggal_keluar: formatDateOnly(row.tanggal_transaksi),
    petugas: row.petugas || 'admin'
  };
}

export function mapAsetDto(row) {
  return {
    id: row.id,
    id_aset: row.kode_aset,
    nama_barang: row.nama_barang,
    kategori: row.kategori,
    jumlah_total: Number(row.jumlah_total),
    jumlah_tersedia: Number(row.jumlah_tersedia),
    kondisi_fisik: mapKondisiAsetToUi(row.kondisi_fisik),
    keterangan_lokasi: row.keterangan_lokasi || ''
  };
}

export function mapAgendaDto(row) {
  return {
    id_agenda: row.kode_agenda,
    judul_kegiatan: row.judul_kegiatan,
    kategori: row.kategori,
    tanggal_jam: row.label_jadwal || formatDateOnly(row.waktu_mulai),
    lokasi: row.lokasi || '',
    status: mapStatusAgendaToUi(row.status)
  };
}

export function mapPengumumanDto(row) {
  return {
    id_pengumuman: row.kode_pengumuman,
    tanggal: formatDateOnly(row.tanggal),
    tipe: row.tipe,
    judul: row.judul,
    isi_pengumuman: row.isi_pengumuman
  };
}

export function mapUmkmDto(row) {
  return {
    id: row.id,
    id_umkm: row.kode_umkm,
    nama_pemilik: row.nama_pemilik,
    nama_usaha: row.nama_usaha,
    kategori_usaha: row.kategori_usaha,
    deskripsi: row.deskripsi || '',
    no_hp: row.no_hp || '',
    alamat_lokasi: row.alamat_lokasi || '',
    status: mapStatusUmkmToUi(row.status)
  };
}

export function mapSuratDto(row) {
  return {
    id: row.id,
    id_tiket: row.kode_tiket,
    tanggal: formatDateOnly(row.tanggal_pengajuan),
    jenis_layanan: row.jenis_layanan,
    nama_pemohon: row.nama_pemohon,
    no_wa: row.no_wa,
    nik_no_rumah: row.nik_no_rumah || '',
    no_surat: row.nomor_surat || '',
    status: mapStatusTiketToUi(row.status)
  };
}

export function mapPeminjamanAsetDto(row) {
  return {
    id: row.id,
    id_tiket: row.kode_tiket,
    tanggal: formatDateOnly(row.tanggal_pinjam),
    nama_peminjam: row.nama_peminjam,
    no_wa: row.no_wa,
    no_rumah: row.no_rumah || '',
    barang: row.nama_barang || '',
    jumlah_unit: Number(row.jumlah_unit),
    status: mapStatusPinjamToUi(row.status)
  };
}

export function mapPengaduanDto(row) {
  return {
    id: row.id,
    id_tiket: row.kode_tiket,
    tanggal: formatDateOnly(row.tanggal_laporan),
    jenis_layanan: row.kategori,
    nama_pengadu: row.nama_pelapor,
    no_wa: row.no_wa || '',
    lokasi_kejadian: row.lokasi_kejadian || '',
    detail_pengaduan: row.deskripsi,
    status: mapStatusTiketToUi(row.status)
  };
}

export function mapTarifIuranDto(row) {
  return {
    id: row.id,
    jenis_iuran_id: row.jenis_iuran_id,
    nama_iuran: row.nama_iuran || 'Iuran Bulanan',
    nominal: Number(row.nominal),
    berlaku_mulai: formatDateOnly(row.berlaku_mulai),
    berlaku_sampai: row.berlaku_sampai ? formatDateOnly(row.berlaku_sampai) : null,
    keterangan: row.keterangan || '',
    aktif: Boolean(row.aktif)
  };
}
