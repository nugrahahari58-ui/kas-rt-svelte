<script>
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { appState, isSuperAdmin, logoutSession } from '../store.svelte.js';

  let pendingLayananCount = $derived(
    appState.pengaduanSaran.filter((a) => a.status !== 'Selesai').length +
      appState.permohonanSurat.filter((s) => s.status !== 'Selesai').length
  );

  let superAdmin = $derived(isSuperAdmin());
  let isSettingsRoute = $derived(page.url.pathname.startsWith('/settings'));
  let settingMenuOpen = $state(false);

  $effect(() => {
    if (isSettingsRoute) {
      settingMenuOpen = true;
    }
  });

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
    }
  ];

  const settingSubItems = [
    { href: '/settings', label: 'Pengaturan Umum', icon: 'fa-sliders' },
    { href: '/settings/ui', label: 'Setting UI', icon: 'fa-display' }
  ];

  async function handleLogout() {
    await logoutSession();
    await goto('/');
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
        <a
          href="/{menu.id}"
          class="ap-nav-item"
          class:active={page.url.pathname === `/${menu.id}`}
          onclick={() => (appState.mobileSidebarOpen = false)}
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
        </a>
      {/each}
    {/each}

    <div class="ap-nav-group-label">SISTEM</div>
    {#if superAdmin}
      <button
        type="button"
        class="ap-nav-item ap-nav-parent"
        class:active-parent={isSettingsRoute}
        aria-expanded={settingMenuOpen}
        aria-controls="sidebar-setting-submenu"
        onclick={() => (settingMenuOpen = !settingMenuOpen)}
      >
        <span class="ap-nav-item-left">
          <i class="fa-solid fa-gear"></i>
          <span>Setting</span>
        </span>
        <i class="fa-solid fa-chevron-down ap-nav-chevron" class:open={settingMenuOpen}></i>
      </button>

      {#if settingMenuOpen}
        <div id="sidebar-setting-submenu" class="ap-nav-submenu" role="group" aria-label="Submenu Setting">
          {#each settingSubItems as sub (sub.href)}
            <a
              href={sub.href}
              class="ap-nav-subitem"
              class:active={page.url.pathname === sub.href}
              onclick={() => (appState.mobileSidebarOpen = false)}
            >
              <i class="fa-solid {sub.icon}"></i>
              <span>{sub.label}</span>
            </a>
          {/each}
        </div>
      {/if}
    {:else}
      <a
        href="/settings"
        class="ap-nav-item"
        class:active={page.url.pathname === '/settings'}
        onclick={() => (appState.mobileSidebarOpen = false)}
      >
        <span class="ap-nav-item-left">
          <i class="fa-solid fa-sliders"></i>
          <span>Pengaturan</span>
        </span>
      </a>
    {/if}
  </nav>

  <div class="ap-sidebar-footer">
    <div class="ap-user-card mb-2">
      <div class="ap-avatar">
        {(appState.user?.fullname || 'P').slice(0, 1).toUpperCase()}
      </div>
      <div class="min-w-0 flex-grow-1 lh-sm">
        <div class="fw-semibold small text-ink text-truncate">{appState.user?.fullname || 'Pengurus'}</div>
        <div class="text-ink-muted" style="font-size: 0.72rem;">{appState.user?.role || 'Admin'} • Aktif</div>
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
