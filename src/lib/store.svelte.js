const STORAGE_KEY = 'kas_rt_svelte_v1';
const THEME_STORAGE_KEY = 'kas_rt_theme_prefs';

export const ACCENT_PRESETS = [
  { id: 'royal', label: 'Royal Blue', hex: '#4680FF', desc: 'Able Pro Default' },
  { id: 'emerald', label: 'Emerald Teal', hex: '#0F766E', desc: 'Tenang & Segar' },
  { id: 'indigo', label: 'Indigo Violet', hex: '#6366F1', desc: 'Modern SaaS' },
  { id: 'amber', label: 'Warm Amber', hex: '#D97706', desc: 'Hangat & Tegas' },
  { id: 'rose', label: 'Coral Rose', hex: '#E11D48', desc: 'Enerjik & Dinamis' }
];

const VALID_ACCENTS = ACCENT_PRESETS.map((a) => a.id);

const defaultData = {
  settings: {
    rt_name: 'RT 01 / RW 02',
    rt_sub: 'Kebersamaan Membangun Lingkungan',
    hero_title: 'Bersama Warga, Membangun Lingkungan yang Nyaman dan Harmonis',
    hero_subtitle: 'Platform digital untuk memudahkan komunikasi, informasi, dan pelayanan di lingkungan rukun tetangga dan rukun warga.',
    nominal_iuran: 50000,
    kategori_pemasukan: ['Iuran Bulanan', 'Sumbangan', 'Lain-lain'],
    kategori_pengeluaran: ['Kebersihan', 'Keamanan', 'Sosial', 'Operasional', 'Lain-lain'],
    kategori_aset: ['Peralatan', 'Perlengkapan Acara', 'Alat Kebersihan', 'Lain-lain'],
    kategori_surat: ['Pembuatan KTP', 'Pembuatan KK', 'Surat Keterangan Domisili', 'Surat Keterangan Usaha', 'Lainnya']
  },
  warga: [
    { id_warga: 'W-001', no_kk: '3271011234560001', nik: '3271012345670001', nama: 'Budi Santoso', no_rumah: 'A-01', jenis_kelamin: 'Laki-laki', agama: 'Islam', tanggal_lahir: '1990-05-15', status_tinggal: 'Tetap', status_pernikahan: 'Menikah', posisi_keluarga: 'Kepala Keluarga', no_hp: '081234567890', status_warga: 'Aktif' },
    { id_warga: 'W-002', no_kk: '3271011234560001', nik: '3271012345670002', nama: 'Siti Aminah', no_rumah: 'A-01', jenis_kelamin: 'Perempuan', agama: 'Islam', tanggal_lahir: '1995-10-20', status_tinggal: 'Tetap', status_pernikahan: 'Menikah', posisi_keluarga: 'Anggota Keluarga', no_hp: '089876543210', status_warga: 'Aktif' },
    { id_warga: 'W-003', no_kk: '3271011234560002', nik: '3271012345670003', nama: 'Joko Widodo', no_rumah: 'B-05', jenis_kelamin: 'Laki-laki', agama: 'Islam', tanggal_lahir: '1965-06-21', status_tinggal: 'Tetap', status_pernikahan: 'Menikah', posisi_keluarga: 'Kepala Keluarga', no_hp: '08111222333', status_warga: 'Aktif' },
    { id_warga: 'W-004', no_kk: '3271011234560003', nik: '3271012345670004', nama: 'Dewi Lestari', no_rumah: 'C-12', jenis_kelamin: 'Perempuan', agama: 'Kristen', tanggal_lahir: '1988-12-05', status_tinggal: 'Kontrak', status_pernikahan: 'Menikah', posisi_keluarga: 'Kepala Keluarga', no_hp: '085711122233', status_warga: 'Aktif' }
  ],
  iuran: [
    { id_iuran: 'TX-I-001', id_warga: 'W-001', nama_pembayar: 'Budi Santoso', bulan: 'Januari', tahun: '2026', kategori: 'Iuran Bulanan', jumlah: 50000, tanggal_bayar: '2026-01-05', petugas: 'admin' },
    { id_iuran: 'TX-I-002', id_warga: 'W-003', nama_pembayar: 'Joko Widodo', bulan: 'Januari', tahun: '2026', kategori: 'Iuran Bulanan', jumlah: 50000, tanggal_bayar: '2026-01-06', petugas: 'admin' },
    { id_iuran: 'TX-I-003', id_warga: 'W-001', nama_pembayar: 'Budi Santoso', bulan: 'Februari', tahun: '2026', kategori: 'Iuran Bulanan', jumlah: 50000, tanggal_bayar: '2026-02-05', petugas: 'admin' },
    { id_iuran: 'TX-I-004', id_warga: 'EXTERNAL', nama_pembayar: 'Donatur Blok A', bulan: 'Februari', tahun: '2026', kategori: 'Sumbangan', jumlah: 250000, tanggal_bayar: '2026-02-10', petugas: 'admin' }
  ],
  kasKeluar: [
    { id_keluar: 'TX-K-001', keperluan: 'Pembelian Lampu Jalan Gang 3', kategori: 'Operasional', jumlah: 150000, tanggal_keluar: '2026-01-15', petugas: 'admin' },
    { id_keluar: 'TX-K-002', keperluan: 'Konsumsi Kerja Bakti Bulanan', kategori: 'Kebersihan', jumlah: 100000, tanggal_keluar: '2026-01-20', petugas: 'admin' }
  ],
  aset: [
    { id_aset: 'AST-001', nama_barang: 'Tenda RT', kategori: 'Perlengkapan Acara', jumlah_total: 3, jumlah_tersedia: 2, kondisi_fisik: 'Baik', keterangan_lokasi: 'Gudang Balai Warga' },
    { id_aset: 'AST-002', nama_barang: 'Kursi Plastik', kategori: 'Perlengkapan Acara', jumlah_total: 150, jumlah_tersedia: 120, kondisi_fisik: 'Baik', keterangan_lokasi: 'Balai Warga' },
    { id_aset: 'AST-003', nama_barang: 'Sound System', kategori: 'Peralatan', jumlah_total: 2, jumlah_tersedia: 1, kondisi_fisik: 'Baik', keterangan_lokasi: 'Pos Ronda' }
  ],
  agenda: [
    { id_agenda: 'AGD-001', judul_kegiatan: 'Kerja Bakti Lingkungan', kategori: 'GORO', tanggal_jam: '25 Mei 2026 (07.00 WIB)', lokasi: 'Lapangan RT', status: 'AKAN DATANG' },
    { id_agenda: 'AGD-002', judul_kegiatan: 'Rapat Pengurus RT', kategori: 'RAPAT', tanggal_jam: '28 Mei 2026 (19.30 WIB)', lokasi: 'Rumah Ketua RT', status: 'TERJADWAL' }
  ],
  pengumuman: [
    { id_pengumuman: 'PGM-001', tanggal: '2026-05-20', tipe: 'PENTING', judul: 'Jadwal Pengangkutan Sampah Baru', isi_pengumuman: 'Mulai bulan depan pengangkutan sampah dilakukan setiap hari Selasa dan Jumat pagi.' }
  ],
  umkm: [
    { id_umkm: 'UMKM-001', nama_pemilik: 'Budi Santoso', nama_usaha: 'Katering Berkah Jaya', kategori_usaha: 'Kuliner / Makanan & Minuman', deskripsi: 'Menerima pesanan nasi kotak dan aneka kue basah.', no_hp: '081234567890', alamat_lokasi: 'Blok A-01', status: 'Aktif' },
    { id_umkm: 'UMKM-002', nama_pemilik: 'Dewi Lestari', nama_usaha: 'Dewi Laundry & Dry Clean', kategori_usaha: 'Jasa / Service', deskripsi: 'Cuci bersih, wangi, kilat 1 hari selesai.', no_hp: '085711122233', alamat_lokasi: 'Blok C-12', status: 'Aktif' }
  ],
  permohonanSurat: [
    { id_tiket: 'SRT-001', tanggal: '2026-06-01', jenis_layanan: 'Pembuatan KTP', nama_pemohon: 'Budi Santoso', no_wa: '081234567890', nik_no_rumah: '3271012345670001 / A-01', no_surat: '001/RT01/VI/2026', status: 'Selesai' }
  ],
  peminjamanAset: [
    { id_tiket: 'PJM-001', tanggal: '2026-06-02', nama_peminjam: 'Joko Widodo', no_wa: '08111222333', no_rumah: 'B-05', barang: 'Kursi Plastik', jumlah_unit: 30, status: 'Disetujui' }
  ],
  pengaduanSaran: [
    { id_tiket: 'ADN-001', tanggal: '2026-06-03', jenis_layanan: 'Laporan Kebersihan', nama_pengadu: 'Dewi Lestari', no_wa: '085711122233', lokasi_kejadian: 'Taman Blok B', detail_pengaduan: 'Lampu taman mati sejak kemarin malam.', status: 'Pending' }
  ]
};

function loadSavedData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error(e);
  }
  return structuredClone(defaultData);
}

function loadThemePrefs() {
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
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.accent = accent;
  root.dataset.bsTheme = theme;
}

function persistThemePrefs(theme, accent) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ theme, accent }));
  } catch (e) {
    console.error('Gagal menyimpan preferensi tema:', e);
  }
}

const initial = loadSavedData();
const initialTheme = loadThemePrefs();
applyThemeToDom(initialTheme.theme, initialTheme.accent);

export const appState = $state({
  isLoggedIn: false,
  showLoginModal: false,
  mobileSidebarOpen: false,
  activePage: 'dashboard',
  user: { username: 'admin', fullname: 'Super Admin', role: 'Admin' },
  ...initial
});

// Non-persisted UI preferences & feedback state (never serialized into kas_rt_svelte_v1)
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

export function saveState() {
  try {
    const dataToSave = {
      settings: appState.settings,
      warga: appState.warga,
      iuran: appState.iuran,
      kasKeluar: appState.kasKeluar,
      aset: appState.aset,
      agenda: appState.agenda,
      pengumuman: appState.pengumuman,
      umkm: appState.umkm,
      permohonanSurat: appState.permohonanSurat,
      peminjamanAset: appState.peminjamanAset,
      pengaduanSaran: appState.pengaduanSaran
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
  } catch (e) {
    console.error('Gagal menyimpan ke localStorage:', e);
  }
}

export function formatRupiah(angka) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(Number(angka) || 0);
}

export function maskNIK(nik) {
  if (!nik) return '-';
  const s = String(nik);
  if (s.length <= 6) return s;
  return s.slice(0, 6) + '*'.repeat(s.length - 6);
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
