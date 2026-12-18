<script>
  import { appState } from '../store.svelte.js';

  const menus = [
    { id: 'dashboard', label: 'Dashboard', icon: 'fa-chart-line' },
    { id: 'warga', label: 'Profil Warga', icon: 'fa-users' },
    { id: 'arus-kas', label: 'Arus Kas', icon: 'fa-money-bill-trend-up' },
    { id: 'ceklist-iuran', label: 'Ceklist Iuran', icon: 'fa-square-check' },
    { id: 'aset', label: 'Aset & Inventaris', icon: 'fa-boxes-stacked' },
    { id: 'layanan-warga', label: 'Layanan Warga', icon: 'fa-handshake-angle' },
    { id: 'umkm', label: 'Daftar UMKM', icon: 'fa-store' },
    { id: 'settings', label: 'Pengaturan', icon: 'fa-sliders' }
  ];

  function selectPage(id) {
    appState.activePage = id;
    appState.mobileSidebarOpen = false;
  }
</script>

{#if appState.mobileSidebarOpen}
  <div class="sidebar-overlay d-lg-none" onclick={() => (appState.mobileSidebarOpen = false)}></div>
{/if}

<aside class="sidebar" class:active={appState.mobileSidebarOpen}>
  <div class="sidebar-brand">
    <i class="fa-solid fa-city text-primary"></i>
    <span>ADMIN {appState.settings.rt_name}</span>
  </div>

  <div class="sidebar-menu">
    {#each menus as menu}
      <button
        class="nav-item-custom"
        class:active={appState.activePage === menu.id}
        onclick={() => selectPage(menu.id)}
      >
        <i class="fa-solid {menu.icon}" style="width: 18px;"></i>
        <span>{menu.label}</span>
      </button>
    {/each}
  </div>

  <div class="p-3 border-top border-secondary mt-auto">
    <button
      class="btn btn-outline-danger w-100 d-flex align-items-center justify-content-center gap-2"
      onclick={() => (appState.isLoggedIn = false)}
    >
      <i class="fa-solid fa-sign-out-alt"></i>
      <span>Keluar Kas RT</span>
    </button>
  </div>
</aside>
