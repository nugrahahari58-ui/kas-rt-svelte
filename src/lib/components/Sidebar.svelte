<script>
  import { appState, showToast } from '../store.svelte.js';

  let pendingLayananCount = $derived(
    appState.pengaduanSaran.filter((a) => a.status !== 'Selesai').length +
      appState.permohonanSurat.filter((s) => s.status !== 'Selesai').length
  );

  const navGroups = [
    {
      label: 'UTAMA',
      items: [{ id: 'dashboard', label: 'Dashboard', icon: 'fa-chart-line' }]
    },
    {
      label: 'KEUANGAN',
      items: [
        { id: 'arus-kas', label: 'Arus Kas', icon: 'fa-money-bill-trend-up' },
        { id: 'ceklist-iuran', label: 'Ceklist Iuran', icon: 'fa-square-check' }
      ]
    },
    {
      label: 'OPERASIONAL',
      items: [
        { id: 'warga', label: 'Profil Warga', icon: 'fa-users' },
        { id: 'aset', label: 'Aset & Inventaris', icon: 'fa-boxes-stacked' },
        { id: 'layanan-warga', label: 'Layanan Warga', icon: 'fa-handshake-angle', showBadge: true },
        { id: 'umkm', label: 'Daftar UMKM', icon: 'fa-store' }
      ]
    },
    {
      label: 'SISTEM',
      items: [{ id: 'settings', label: 'Pengaturan', icon: 'fa-sliders' }]
    }
  ];

  function selectPage(id) {
    appState.activePage = id;
    appState.mobileSidebarOpen = false;
  }

  function handleLogout() {
    appState.isLoggedIn = false;
    appState.mobileSidebarOpen = false;
    showToast('Anda telah keluar dari panel pengurus.', 'info');
  }
</script>

{#if appState.mobileSidebarOpen}
  <div
    class="sidebar-overlay d-lg-none"
    role="presentation"
    onclick={() => (appState.mobileSidebarOpen = false)}
  ></div>
{/if}

<aside class="ap-sidebar" class:active={appState.mobileSidebarOpen} aria-label="Navigasi Admin">
  <div class="ap-sidebar-brand">
    <div class="ap-brand-mark">
      <i class="fa-solid fa-city"></i>
    </div>
    <div class="min-w-0 flex-grow-1">
      <div class="fw-bold font-display text-ink lh-1 text-truncate" style="font-size: 0.95rem;">
        {appState.settings.rt_name}
      </div>
      <small class="text-ink-muted d-block text-truncate" style="font-size: 0.7rem;">
        Panel Pengurus RT
      </small>
    </div>
    <button
      type="button"
      class="btn-icon-sm d-lg-none"
      aria-label="Tutup Menu"
      onclick={() => (appState.mobileSidebarOpen = false)}
    >
      <i class="fa-solid fa-xmark"></i>
    </button>
  </div>

  <nav class="ap-sidebar-scroll">
    {#each navGroups as group (group.label)}
      <div class="ap-nav-group-label">{group.label}</div>
      {#each group.items as menu (menu.id)}
        <button
          type="button"
          class="ap-nav-item"
          class:active={appState.activePage === menu.id}
          onclick={() => selectPage(menu.id)}
        >
          <span class="ap-nav-item-left">
            <i class="fa-solid {menu.icon}"></i>
            <span>{menu.label}</span>
          </span>
          {#if menu.showBadge && pendingLayananCount > 0}
            <span class="ap-badge ap-badge-danger tabular-nums" style="padding: 0.16rem 0.5rem;">
              {pendingLayananCount}
            </span>
          {/if}
        </button>
      {/each}
    {/each}
  </nav>

  <div class="ap-sidebar-footer">
    <div class="ap-user-card mb-2">
      <div class="ap-avatar">
        {appState.user.fullname.slice(0, 1).toUpperCase()}
      </div>
      <div class="min-w-0 flex-grow-1 lh-sm">
        <div class="fw-semibold small text-ink text-truncate">{appState.user.fullname}</div>
        <div class="text-ink-muted" style="font-size: 0.72rem;">{appState.user.role} • Aktif</div>
      </div>
      <button
        type="button"
        class="btn-icon-sm danger"
        title="Keluar Kas RT"
        aria-label="Keluar Kas RT"
        onclick={handleLogout}
      >
        <i class="fa-solid fa-right-from-bracket"></i>
      </button>
    </div>
  </div>
</aside>
