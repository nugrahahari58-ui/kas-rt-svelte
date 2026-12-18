<script>
  import { appState } from './lib/store.svelte.js';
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

  const pageTitles = {
    dashboard: 'Dashboard',
    warga: 'Profil Warga',
    'arus-kas': 'Arus Kas',
    'ceklist-iuran': 'Ceklist Iuran',
    aset: 'Aset & Inventaris',
    'layanan-warga': 'Layanan Warga',
    umkm: 'Daftar UMKM Warga',
    settings: 'Pengaturan Sistem'
  };
</script>

{#if !appState.isLoggedIn}
  <LandingPage />
  <LoginModal />
{:else}
  <Sidebar />
  <div class="main-content">
    <header class="main-header">
      <div class="d-flex align-items-center gap-3">
        <button class="btn btn-light d-lg-none border" onclick={() => (appState.mobileSidebarOpen = !appState.mobileSidebarOpen)}>
          <i class="fa-solid fa-bars"></i>
        </button>
        <h5 class="fw-bold mb-0">{pageTitles[appState.activePage] || 'Dashboard'}</h5>
      </div>

      <div class="d-flex align-items-center gap-2">
        <div class="text-end d-none d-sm-block">
          <div class="fw-semibold small lh-1">{appState.user.fullname}</div>
          <span class="badge bg-secondary-subtle text-secondary" style="font-size: 0.7rem;">{appState.user.role}</span>
        </div>
        <div class="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center fw-bold" style="width: 38px; height: 38px;">
          {appState.user.fullname.slice(0, 1).toUpperCase()}
        </div>
      </div>
    </header>

    <main class="p-4">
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
