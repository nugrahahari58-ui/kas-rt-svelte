<script>
  import { appState, uiState, toggleTheme, initApp } from './lib/store.svelte.js';
  import LandingPage from './lib/components/LandingPage.svelte';
  import LoginModal from './lib/components/LoginModal.svelte';
  import Sidebar from './lib/components/Sidebar.svelte';
  import Dashboard from './lib/components/Dashboard.svelte';
  import WargaPage from './lib/components/WargaPage.svelte';
  import ArusKasPage from './lib/components/ArusKasPage.svelte';
  import CeklistIuranPage from './lib/components/CeklistIuranPage.svelte';
  import AsetPage from './lib/components/AsetPage.svelte';
  import LayananWargaPage from './lib/components/LayananWargaPage.svelte';
  import UmkmPage from './lib/components/UmkmPage.svelte';
  import SettingsPage from './lib/components/SettingsPage.svelte';
  import UiFeedback from './lib/components/UiFeedback.svelte';

  const pageMeta = {
    dashboard: { title: 'Dashboard', sub: 'Ringkasan keuangan & aktivitas lingkungan' },
    warga: { title: 'Profil Warga', sub: 'Manajemen data kependudukan RT/RW' },
    'arus-kas': { title: 'Arus Kas', sub: 'Buku besar pemasukan dan pengeluaran kas' },
    'ceklist-iuran': { title: 'Ceklist Iuran', sub: 'Pemantauan pembayaran iuran bulanan per KK' },
    aset: { title: 'Aset & Inventaris', sub: 'Daftar perlengkapan dan ketersediaan barang RT' },
    'layanan-warga': { title: 'Layanan Warga', sub: 'Kelola permohonan surat & pengaduan masuk' },
    umkm: { title: 'Daftar UMKM Warga', sub: 'Direktori usaha produktif warga sekitar' },
    settings: { title: 'Pengaturan Sistem', sub: 'Konfigurasi identitas RT, tarif iuran & portal' }
  };

  let currentMeta = $derived(pageMeta[appState.activePage] || pageMeta.dashboard);
  let pendingLayananCount = $derived(
    appState.pengaduanSaran.filter((a) => a.status !== 'Selesai').length +
      appState.permohonanSurat.filter((s) => s.status !== 'Selesai').length
  );

  let bootInitialized = false;
  $effect(() => {
    if (!bootInitialized) {
      bootInitialized = true;
      initApp();
    }
  });
</script>

{#if appState.loading}
  <div class="d-flex flex-column align-items-center justify-content-center min-vh-100 p-4 text-center">
    <div class="ap-brand-mark mb-3" style="width: 52px; height: 52px; font-size: 1.25rem;">
      <i class="fa-solid fa-spinner fa-spin"></i>
    </div>
    <h6 class="fw-bold font-display text-ink mb-1">Menghubungkan ke Database...</h6>
    <small class="text-ink-muted">Memuat data langsung dari server PostgreSQL</small>
  </div>
{:else if !appState.isLoggedIn}
  {#if appState.dbError}
    <div class="bg-danger text-white py-2 px-3 small">
      <div class="container d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div class="d-flex align-items-center gap-2">
          <i class="fa-solid fa-triangle-exclamation"></i>
          <span><strong>Koneksi Database Terputus:</strong> {appState.dbError}</span>
        </div>
        <button type="button" class="btn btn-light btn-sm fw-semibold px-3" onclick={() => initApp()}>
          <i class="fa-solid fa-rotate-right me-1"></i> Coba Lagi
        </button>
      </div>
    </div>
  {/if}
  <LandingPage />
  <LoginModal />
{:else}
  <Sidebar />
  <div class="ap-main">
    <header class="ap-topbar">
      <div class="d-flex align-items-center gap-3 min-w-0">
        <button
          type="button"
          class="btn-icon d-lg-none"
          aria-label="Buka Menu Navigasi"
          onclick={() => (appState.mobileSidebarOpen = !appState.mobileSidebarOpen)}
        >
          <i class="fa-solid fa-bars"></i>
        </button>
        <div class="min-w-0">
          <h5 class="fw-bold font-display mb-0 text-ink text-truncate">{currentMeta.title}</h5>
          <small class="text-ink-muted d-none d-sm-block text-truncate" style="font-size: 0.74rem;">
            {currentMeta.sub}
          </small>
        </div>
      </div>

      <div class="d-flex align-items-center gap-2">
        <!-- Ctrl + K Search Trigger -->
        <button
          type="button"
          class="ap-search-trigger d-none d-md-inline-flex"
          onclick={() => (uiState.showCommandPalette = true)}
        >
          <i class="fa-solid fa-magnifying-glass"></i>
          <span>Cari cepat...</span>
          <span class="ap-kbd">Ctrl K</span>
        </button>

        <button
          type="button"
          class="btn-icon d-md-none"
          aria-label="Pencarian Cepat"
          onclick={() => (uiState.showCommandPalette = true)}
        >
          <i class="fa-solid fa-magnifying-glass"></i>
        </button>

        <!-- Pending Layanan Notification Bell -->
        <button
          type="button"
          class="btn-icon position-relative"
          aria-label="Notifikasi Layanan Pending"
          title={pendingLayananCount > 0
            ? `${pendingLayananCount} layanan menunggu tindak lanjut`
            : 'Semua layanan selesai'}
          onclick={() => (appState.activePage = 'layanan-warga')}
        >
          <i class="fa-regular fa-bell"></i>
          {#if pendingLayananCount > 0}
            <span
              class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger tabular-nums"
              style="font-size: 0.62rem; padding: 0.25rem 0.42rem;"
            >
              {pendingLayananCount}
            </span>
          {/if}
        </button>

        <!-- Light/Dark Mode Toggle -->
        <button
          type="button"
          class="btn-icon"
          aria-label="Ganti Mode Gelap atau Terang"
          title={uiState.theme === 'dark' ? 'Beralih ke Light Mode' : 'Beralih ke Dark Mode'}
          onclick={toggleTheme}
        >
          <i class="fa-solid {uiState.theme === 'dark' ? 'fa-sun text-warning' : 'fa-moon'}"></i>
        </button>

        <!-- User Avatar Chip -->
        <div class="d-flex align-items-center gap-2 ps-2 ms-1 border-start" style="border-color: var(--border) !important;">
          <div class="text-end d-none d-sm-block lh-sm">
            <div class="fw-semibold small text-ink">{appState.user?.fullname || 'Pengurus'}</div>
            <span class="ap-badge ap-badge-accent" style="font-size: 0.65rem; padding: 0.14rem 0.45rem;">
              {appState.user?.role || 'Admin'}
            </span>
          </div>
          <div class="ap-avatar" style="width: 36px; height: 36px;">
            {(appState.user?.fullname || 'P').slice(0, 1).toUpperCase()}
          </div>
        </div>
      </div>
    </header>

    <main class="ap-content">
      {#if appState.dbError}
        <div class="alert alert-danger d-flex flex-wrap align-items-center justify-content-between gap-2 rounded-3 mb-4">
          <div class="small d-flex align-items-center gap-2">
            <i class="fa-solid fa-triangle-exclamation"></i>
            <span><strong>Koneksi Database Terputus:</strong> {appState.dbError}</span>
          </div>
          <button type="button" class="btn btn-danger btn-sm px-3" onclick={() => initApp()}>
            <i class="fa-solid fa-rotate-right me-1"></i> Coba Lagi
          </button>
        </div>
      {/if}
      {#if appState.activePage === 'dashboard'}
        <Dashboard />
      {:else if appState.activePage === 'warga'}
        <WargaPage />
      {:else if appState.activePage === 'arus-kas'}
        <ArusKasPage />
      {:else if appState.activePage === 'ceklist-iuran'}
        <CeklistIuranPage />
      {:else if appState.activePage === 'aset'}
        <AsetPage />
      {:else if appState.activePage === 'layanan-warga'}
        <LayananWargaPage />
      {:else if appState.activePage === 'umkm'}
        <UmkmPage />
      {:else if appState.activePage === 'settings'}
        <SettingsPage />
      {/if}
    </main>
  </div>
{/if}

<UiFeedback />
