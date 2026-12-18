<script>
  import { appState, uiState, toggleTheme } from './lib/store.svelte.js';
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
</script>

{#if !appState.isLoggedIn}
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
            <div class="fw-semibold small text-ink">{appState.user.fullname}</div>
            <span class="ap-badge ap-badge-accent" style="font-size: 0.65rem; padding: 0.14rem 0.45rem;">
              {appState.user.role}
            </span>
          </div>
          <div class="ap-avatar" style="width: 36px; height: 36px;">
            {appState.user.fullname.slice(0, 1).toUpperCase()}
          </div>
        </div>
      </div>
    </header>

    <main class="ap-content">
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
