import { browser } from '$app/environment';
import {
  clearAuthToken,
  fetchAdminBootstrap,
  fetchMe,
  fetchPublicBootstrap,
  getAdminProperti,
  getAuthToken,
  setUnauthorizedHandler
} from './api.js';

const THEME_STORAGE_KEY = 'kas_rt_theme_prefs';

export const ACCENT_PRESETS = [
  { id: 'royal', label: 'Royal Blue', hex: '#4680FF', desc: 'Able Pro Default' },
  { id: 'emerald', label: 'Emerald Teal', hex: '#0F766E', desc: 'Tenang & Segar' },
  { id: 'indigo', label: 'Indigo Violet', hex: '#6366F1', desc: 'Modern SaaS' },
  { id: 'amber', label: 'Warm Amber', hex: '#D97706', desc: 'Hangat & Tegas' },
  { id: 'rose', label: 'Coral Rose', hex: '#E11D48', desc: 'Enerjik & Dinamis' }
];

const VALID_ACCENTS = ACCENT_PRESETS.map((a) => a.id);

export const DEFAULT_VISIBILITAS_KEUANGAN = {
  saldo_awal: true,
  pemasukan_iuran: true,
  kas_keluar: true,
  sisa_saldo_kas: true
};

export function normalizeVisibilitasKeuangan(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    saldo_awal: typeof src.saldo_awal === 'boolean' ? src.saldo_awal : true,
    pemasukan_iuran: typeof src.pemasukan_iuran === 'boolean' ? src.pemasukan_iuran : true,
    kas_keluar: typeof src.kas_keluar === 'boolean' ? src.kas_keluar : true,
    sisa_saldo_kas: typeof src.sisa_saldo_kas === 'boolean' ? src.sisa_saldo_kas : true
  };
}

export const DEFAULT_SETTING_UI = {
  visible_card_arus_kas: true,
  tampilkan_pengurus_ceklist: false
};

export function normalizeSettingUi(raw, fallback = DEFAULT_SETTING_UI) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const base = fallback && typeof fallback === 'object' ? fallback : DEFAULT_SETTING_UI;
  return {
    visible_card_arus_kas:
      typeof src.visible_card_arus_kas === 'boolean'
        ? src.visible_card_arus_kas
        : typeof base.visible_card_arus_kas === 'boolean'
          ? base.visible_card_arus_kas
          : DEFAULT_SETTING_UI.visible_card_arus_kas,
    tampilkan_pengurus_ceklist:
      typeof src.tampilkan_pengurus_ceklist === 'boolean'
        ? src.tampilkan_pengurus_ceklist
        : typeof base.tampilkan_pengurus_ceklist === 'boolean'
          ? base.tampilkan_pengurus_ceklist
          : DEFAULT_SETTING_UI.tampilkan_pengurus_ceklist
  };
}

export const DEFAULT_RINGKASAN_DEMOGRAFI = {
  total_properti: 0,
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

export function normalizeRingkasanDemografi(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    total_properti: Number(raw.total_properti ?? 0),
    total_rumah: Number(raw.total_rumah ?? 0),
    total_fasum: Number(raw.total_fasum ?? 0),
    kk_aktif: Number(raw.kk_aktif ?? 0),
    dihuni_pemilik: Number(raw.dihuni_pemilik ?? 0),
    disewakan: Number(raw.disewakan ?? 0),
    kosong: Number(raw.kosong ?? 0),
    total_jiwa: Number(raw.total_jiwa ?? 0),
    total_pria: Number(raw.total_pria ?? 0),
    total_wanita: Number(raw.total_wanita ?? 0),
    total_anak_l: Number(raw.total_anak_l ?? 0),
    total_anak_p: Number(raw.total_anak_p ?? 0)
  };
}

export const STATUS_HUNIAN_META = {
  DIHUNI_PEMILIK: {
    label: 'Milik Sendiri',
    shortLabel: 'Milik Sendiri',
    badgeClass: 'ap-badge-success',
    icon: 'fa-house-user'
  },
  DISEWAKAN: {
    label: 'Sewa / Kontrak',
    shortLabel: 'Sewa',
    badgeClass: 'ap-badge-info',
    icon: 'fa-key'
  },
  KOSONG: {
    label: 'Kosong',
    shortLabel: 'Kosong',
    badgeClass: 'ap-badge-warning',
    icon: 'fa-house-circle-xmark'
  },
  FASUM: {
    label: 'Fasum',
    shortLabel: 'Fasum',
    badgeClass: 'ap-badge-indigo',
    icon: 'fa-building-columns'
  }
};

export const JENIS_HUBUNGAN_OPTIONS = [
  { value: 'PEMILIK', label: 'Pemilik (Milik Sendiri)', defaultStatusTinggal: 'Tetap' },
  { value: 'PENYEWA', label: 'Penyewa (Kontrak / Sewa)', defaultStatusTinggal: 'Kontrak' },
  { value: 'MENUMPANG', label: 'Menumpang / Domisili', defaultStatusTinggal: 'Domisili' }
];

function loadThemePrefs() {
  if (!browser) return { theme: 'light', accent: 'royal' };
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        accent: VALID_ACCENTS.includes(parsed.accent) ? parsed.accent : 'royal'
      };
    }
  } catch (e) {
    console.error(e);
  }
  return { theme: 'light', accent: 'royal' };
}

function applyThemeToDom(theme, accent) {
  if (!browser || typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.accent = accent;
  root.dataset.bsTheme = theme;
}

function persistThemePrefs(theme, accent) {
  if (!browser) return;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ theme, accent }));
  } catch (e) {
    console.error('Gagal menyimpan preferensi tema:', e);
  }
}

const initialTheme = loadThemePrefs();
applyThemeToDom(initialTheme.theme, initialTheme.accent);

export const appState = $state({
  loading: true,
  dbError: null,
  isLoggedIn: false,
  showLoginModal: false,
  mobileSidebarOpen: false,
  user: null,
  settings: {
    rt_name: '',
    rt_sub: '',
    hero_title: '',
    hero_subtitle: '',
    nominal_iuran: 0,
    kategori_pemasukan: [],
    kategori_pengeluaran: [],
    kategori_aset: [],
    kategori_surat: [],
    visibilitas_keuangan: { ...DEFAULT_VISIBILITAS_KEUANGAN },
    setting_ui: { ...DEFAULT_SETTING_UI }
  },
  ringkasanKas: {
    saldo_awal: 0,
    total_pemasukan: 0,
    total_pengeluaran: 0,
    saldo_berjalan: 0
  },
  statsWarga: {
    total_aktif: 0,
    kepala_keluarga: 0,
    laki_laki: 0,
    perempuan: 0
  },
  warga: [],
  properti: [],
  ringkasan_demografi: null,
  iuran: [],
  ceklistTanpaKas: [],
  kasKeluar: [],
  aset: [],
  agenda: [],
  pengumuman: [],
  umkm: [],
  permohonanSurat: [],
  peminjamanAset: [],
  pengaduanSaran: [],
  tarifIuran: []
});

// UI preferences & feedback state
export const uiState = $state({
  theme: initialTheme.theme,
  accent: initialTheme.accent,
  showCustomizer: false,
  showCommandPalette: false,
  toasts: [],
  confirmDialog: null
});

const toastTimers = new Map();
let toastSeq = 0;

function applyBootstrapPayload(data, includeAdmin = false) {
  if (!data) return;

  if (data.settings) {
    appState.settings = {
      rt_name: data.settings.rt_name ?? '',
      rt_sub: data.settings.rt_sub ?? '',
      hero_title: data.settings.hero_title ?? '',
      hero_subtitle: data.settings.hero_subtitle ?? '',
      nominal_iuran: Number(data.settings.nominal_iuran ?? 0),
      kategori_pemasukan: Array.isArray(data.settings.kategori_pemasukan) ? data.settings.kategori_pemasukan : [],
      kategori_pengeluaran: Array.isArray(data.settings.kategori_pengeluaran) ? data.settings.kategori_pengeluaran : [],
      kategori_aset: Array.isArray(data.settings.kategori_aset) ? data.settings.kategori_aset : [],
      kategori_surat: Array.isArray(data.settings.kategori_surat) ? data.settings.kategori_surat : [],
      visibilitas_keuangan: normalizeVisibilitasKeuangan(data.settings.visibilitas_keuangan),
      setting_ui: normalizeSettingUi(data.settings.setting_ui)
    };
  }

  if (data.ringkasanKas) {
    appState.ringkasanKas = {
      saldo_awal: data.ringkasanKas.saldo_awal === null ? null : Number(data.ringkasanKas.saldo_awal ?? 0),
      total_pemasukan: data.ringkasanKas.total_pemasukan === null ? null : Number(data.ringkasanKas.total_pemasukan ?? 0),
      total_pengeluaran: data.ringkasanKas.total_pengeluaran === null ? null : Number(data.ringkasanKas.total_pengeluaran ?? 0),
      saldo_berjalan: data.ringkasanKas.saldo_berjalan === null ? null : Number(data.ringkasanKas.saldo_berjalan ?? 0)
    };
  }

  if (data.statsWarga) {
    appState.statsWarga = {
      total_aktif: Number(data.statsWarga.total_aktif ?? 0),
      kepala_keluarga: Number(data.statsWarga.kepala_keluarga ?? 0),
      laki_laki: Number(data.statsWarga.laki_laki ?? 0),
      perempuan: Number(data.statsWarga.perempuan ?? 0)
    };
  }

  appState.iuran = Array.isArray(data.iuran) ? data.iuran : [];
  appState.kasKeluar = Array.isArray(data.kasKeluar) ? data.kasKeluar : [];
  appState.aset = Array.isArray(data.aset) ? data.aset : [];
  appState.agenda = Array.isArray(data.agenda) ? data.agenda : [];
  appState.pengumuman = Array.isArray(data.pengumuman) ? data.pengumuman : [];
  appState.umkm = Array.isArray(data.umkm) ? data.umkm : [];

  if (includeAdmin) {
    appState.warga = Array.isArray(data.warga) ? data.warga : [];
    appState.properti = Array.isArray(data.properti) ? data.properti : [];
    appState.ringkasan_demografi = normalizeRingkasanDemografi(data.ringkasan_demografi);
    appState.ceklistTanpaKas = Array.isArray(data.ceklistTanpaKas) ? data.ceklistTanpaKas : [];
    appState.permohonanSurat = Array.isArray(data.permohonanSurat) ? data.permohonanSurat : [];
    appState.peminjamanAset = Array.isArray(data.peminjamanAset) ? data.peminjamanAset : [];
    appState.pengaduanSaran = Array.isArray(data.pengaduanSaran) ? data.pengaduanSaran : [];
    appState.tarifIuran = Array.isArray(data.tarifIuran) ? data.tarifIuran : [];
  } else {
    appState.warga = [];
    appState.properti = [];
    appState.ringkasan_demografi = null;
    appState.ceklistTanpaKas = [];
    appState.permohonanSurat = [];
    appState.peminjamanAset = [];
    appState.pengaduanSaran = [];
    appState.tarifIuran = [];
  }
}

export async function refreshPublicData() {
  const data = await fetchPublicBootstrap();
  applyBootstrapPayload(data, false);
  appState.dbError = null;
  return data;
}

export async function refreshAdminData() {
  const data = await fetchAdminBootstrap();
  applyBootstrapPayload(data, true);
  appState.dbError = null;
  return data;
}

export async function refreshProperti(params = {}) {
  const data = await getAdminProperti(params);
  if (!params.status && !params.blok && !params.q) {
    appState.properti = Array.isArray(data?.properti) ? data.properti : [];
    appState.ringkasan_demografi = normalizeRingkasanDemografi(data?.ringkasan_demografi);
  }
  return data;
}

export async function initApp() {
  appState.loading = true;
  appState.dbError = null;
  try {
    const token = getAuthToken();
    if (token) {
      try {
        const me = await fetchMe();
        appState.user = me.user;
        appState.isLoggedIn = true;
        await refreshAdminData();
        return;
      } catch (authErr) {
        if (authErr?.status === 401 || authErr?.status === 403) {
          clearAuthToken();
          appState.isLoggedIn = false;
          appState.user = null;
        } else {
          throw authErr;
        }
      }
    }
    await refreshPublicData();
  } catch (err) {
    appState.dbError = err?.message || 'Gagal memuat data. Silakan muat ulang halaman.';
  } finally {
    appState.loading = false;
  }
}

export async function logoutSession(silent = false) {
  clearAuthToken();
  appState.isLoggedIn = false;
  appState.user = null;
  appState.properti = [];
  appState.ringkasan_demografi = null;
  appState.ceklistTanpaKas = [];
  appState.mobileSidebarOpen = false;
  uiState.showCommandPalette = false;
  try {
    await refreshPublicData();
  } catch (err) {
    appState.dbError = err?.message || 'Gagal memuat ulang data portal publik.';
  }
  if (!silent) {
    showToast('Anda telah keluar dari panel pengurus.', 'info');
  }
}

setUnauthorizedHandler(() => {
  if (appState.isLoggedIn) {
    logoutSession(true);
    showToast('Sesi login telah berakhir. Silakan masuk kembali.', 'warning');
  }
});

export function setTheme(mode) {
  const next = mode === 'dark' ? 'dark' : 'light';
  uiState.theme = next;
  applyThemeToDom(next, uiState.accent);
  persistThemePrefs(next, uiState.accent);
}

export function toggleTheme() {
  setTheme(uiState.theme === 'dark' ? 'light' : 'dark');
}

export function setAccent(preset) {
  const next = VALID_ACCENTS.includes(preset) ? preset : 'royal';
  uiState.accent = next;
  applyThemeToDom(uiState.theme, next);
  persistThemePrefs(uiState.theme, next);
}

export function resetThemePrefs() {
  uiState.theme = 'light';
  uiState.accent = 'royal';
  applyThemeToDom('light', 'royal');
  persistThemePrefs('light', 'royal');
  showToast('Tema dikembalikan ke default (Light • Royal Blue).', 'info');
}

export function showToast(message, type = 'success', duration = 3400) {
  const id = ++toastSeq;
  uiState.toasts.push({ id, message, type });
  if (duration > 0) {
    const timer = setTimeout(() => {
      dismissToast(id);
    }, duration);
    toastTimers.set(id, timer);
  }
  return id;
}

export function dismissToast(id) {
  const timer = toastTimers.get(id);
  if (timer) {
    clearTimeout(timer);
    toastTimers.delete(id);
  }
  const idx = uiState.toasts.findIndex((t) => t.id === id);
  if (idx !== -1) uiState.toasts.splice(idx, 1);
}

export function requestConfirm({
  title = 'Konfirmasi Tindakan',
  message = 'Apakah Anda yakin ingin melanjutkan?',
  confirmText = 'Ya, Lanjutkan',
  cancelText = 'Batal',
  variant = 'danger',
  onConfirm = () => {}
}) {
  uiState.confirmDialog = { title, message, confirmText, cancelText, variant, onConfirm };
}

export function closeConfirm() {
  uiState.confirmDialog = null;
}

export function isSuperAdmin(user = appState.user) {
  return ['SUPER_ADMIN', 'ADMIN'].includes(String(user?.role || '').toUpperCase());
}

export function setSettingUi(next) {
  appState.settings.setting_ui = normalizeSettingUi(next, appState.settings.setting_ui);
}

export function formatRupiah(angka) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(Number(angka) || 0);
}

export function formatPrivateRupiah(val, isVisible = true) {
  return isVisible && val !== null && val !== undefined ? formatRupiah(val) : 'Rp •••••••';
}

export function maskNIK(nik) {
  if (!nik) return '-';
  const s = String(nik);
  if (s.length <= 6) return s;
  return s.slice(0, 6) + '*'.repeat(s.length - 6);
}

export const KATEGORI_IURAN_OPTIONS = [
  { value: 'Aktif', label: 'Aktif (Wajib Iuran)', shortLabel: 'Aktif', badgeClass: 'ap-badge-success' },
  { value: 'Pengurus', label: 'Pengurus (Bebas Iuran)', shortLabel: 'Pengurus', badgeClass: 'ap-badge-indigo' },
  { value: 'Tidak Mampu', label: 'Tidak Mampu (Bebas Iuran)', shortLabel: 'Tidak Mampu', badgeClass: 'ap-badge-info' },
  { value: 'Kosong', label: 'Kosong (Rumah Kosong / Bebas Iuran)', shortLabel: 'Kosong', badgeClass: 'ap-badge-danger' }
];

export function getKategoriIuran(warga) {
  return warga?.kategori_iuran || 'Aktif';
}

export function isWajibIuran(warga) {
  if ((warga?.status_warga || 'Aktif') !== 'Aktif') return false;
  if (typeof warga?.wajib_iuran === 'boolean') return warga.wajib_iuran;
  return getKategoriIuran(warga) === 'Aktif';
}

export function getKategoriIuranBadgeClass(kategori) {
  const match = KATEGORI_IURAN_OPTIONS.find((opt) => opt.value === (kategori || 'Aktif'));
  return match ? match.badgeClass : 'ap-badge-neutral';
}

export const MONTHS = [
  { key: 'jan', label: 'Jan', full: 'Januari' },
  { key: 'feb', label: 'Feb', full: 'Februari' },
  { key: 'mar', label: 'Mar', full: 'Maret' },
  { key: 'apr', label: 'Apr', full: 'April' },
  { key: 'mei', label: 'Mei', full: 'Mei' },
  { key: 'jun', label: 'Jun', full: 'Juni' },
  { key: 'jul', label: 'Jul', full: 'Juli' },
  { key: 'agt', label: 'Agt', full: 'Agustus' },
  { key: 'sep', label: 'Sep', full: 'September' },
  { key: 'okt', label: 'Okt', full: 'Oktober' },
  { key: 'nov', label: 'Nov', full: 'November' },
  { key: 'des', label: 'Des', full: 'Desember' }
];
