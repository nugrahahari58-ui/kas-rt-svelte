<script>
  import { goto } from '$app/navigation';
  import {
    appState,
    uiState,
    ACCENT_PRESETS,
    setTheme,
    setAccent,
    resetThemePrefs,
    dismissToast,
    closeConfirm,
    showToast
  } from '../store.svelte.js';

  let cmdQuery = $state('');
  let cmdInputEl = $state(null);

  const adminPages = [
    { id: 'dashboard', label: 'Dashboard', desc: 'Ringkasan kas & aktivitas RT', icon: 'fa-chart-line' },
    { id: 'arus-kas', label: 'Arus Kas', desc: 'Catat pemasukan & pengeluaran', icon: 'fa-money-bill-trend-up' },
    { id: 'ceklist-iuran', label: 'Ceklist Iuran', desc: 'Matriks pembayaran 12 bulan', icon: 'fa-square-check' },
    { id: 'warga', label: 'Profil Warga', desc: 'Data penduduk & kepala keluarga', icon: 'fa-users' },
    { id: 'aset', label: 'Aset & Inventaris', desc: 'Daftar barang & perlengkapan RT', icon: 'fa-boxes-stacked' },
    { id: 'layanan-warga', label: 'Layanan Warga', desc: 'Permohonan surat & pengaduan', icon: 'fa-handshake-angle' },
    { id: 'umkm', label: 'Daftar UMKM', desc: 'Direktori usaha warga', icon: 'fa-store' },
    { id: 'settings', label: 'Pengaturan Sistem', desc: 'Nama RT, tarif iuran & landing', icon: 'fa-sliders' }
  ];

  let filteredPages = $derived.by(() => {
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return adminPages;
    return adminPages.filter(
      (p) => p.label.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q) || p.id.includes(q)
    );
  });

  let filteredWarga = $derived.by(() => {
    const q = cmdQuery.trim().toLowerCase();
    const aktif = appState.warga.filter((w) => (w.status_warga || 'Aktif') === 'Aktif');
    if (!q) return aktif.slice(0, 4);
    return aktif
      .filter(
        (w) =>
          w.nama.toLowerCase().includes(q) ||
          String(w.no_rumah || '').toLowerCase().includes(q) ||
          String(w.nik || '').includes(q)
      )
      .slice(0, 6);
  });

  function jumpToPage(id) {
    appState.mobileSidebarOpen = false;
    uiState.showCommandPalette = false;
    cmdQuery = '';
    goto(`/${id}`);
  }

  function confirmProceed() {
    const fn = uiState.confirmDialog?.onConfirm;
    closeConfirm();
    if (typeof fn === 'function') fn();
  }

  function toastIcon(type) {
    if (type === 'danger') return 'fa-circle-xmark text-danger';
    if (type === 'warning') return 'fa-triangle-exclamation text-warning';
    if (type === 'info') return 'fa-circle-info text-accent';
    return 'fa-circle-check text-success';
  }

  $effect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (appState.isLoggedIn) {
          e.preventDefault();
          uiState.showCommandPalette = !uiState.showCommandPalette;
          if (!uiState.showCommandPalette) cmdQuery = '';
        }
        return;
      }
      if (e.key === 'Escape') {
        if (uiState.confirmDialog) {
          closeConfirm();
        } else if (uiState.showCommandPalette) {
          uiState.showCommandPalette = false;
          cmdQuery = '';
        } else if (uiState.showCustomizer) {
          uiState.showCustomizer = false;
        } else if (appState.showLoginModal) {
          appState.showLoginModal = false;
        } else if (appState.mobileSidebarOpen) {
          appState.mobileSidebarOpen = false;
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  $effect(() => {
    if (uiState.showCommandPalette && cmdInputEl) {
      cmdInputEl.focus();
    }
  });
</script>

<!-- Floating Theme Customizer Trigger (Able Pro Signature) -->
<button
  type="button"
  class="customizer-fab"
  aria-label="Buka Pengaturan Tampilan"
  title="Kustomisasi Tema & Warna"
  onclick={() => (uiState.showCustomizer = true)}
>
  <i class="fa-solid fa-gear"></i>
</button>

<!-- Theme Customizer Slide-Over Drawer -->
{#if uiState.showCustomizer}
  <div class="customizer-backdrop" role="presentation" onclick={() => (uiState.showCustomizer = false)}></div>
  <aside class="customizer-drawer" aria-label="Theme Customizer">
    <div class="ap-modal-header">
      <div>
        <h6 class="fw-bold mb-0 font-display">Kustomisasi Tema</h6>
        <small class="text-ink-muted">Mode tampilan & warna aksen</small>
      </div>
      <button
        type="button"
        class="btn-icon-sm"
        aria-label="Tutup Customizer"
        onclick={() => (uiState.showCustomizer = false)}
      >
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>

    <div class="p-4 flex-grow-1 overflow-y-auto">
      <!-- Theme Mode -->
      <div class="mb-4">
        <div class="text-uppercase fw-bold text-ink-muted mb-2" style="font-size: 0.7rem; letter-spacing: 0.08em;">
          Mode Tampilan
        </div>
        <div class="row g-2">
          <div class="col-6">
            <button
              type="button"
              class="accent-swatch justify-content-center flex-column py-3 text-center"
              class:active={uiState.theme === 'light'}
              onclick={() => setTheme('light')}
            >
              <i class="fa-solid fa-sun fa-lg text-warning"></i>
              <span class="small fw-semibold">Light Mode</span>
            </button>
          </div>
          <div class="col-6">
            <button
              type="button"
              class="accent-swatch justify-content-center flex-column py-3 text-center"
              class:active={uiState.theme === 'dark'}
              onclick={() => setTheme('dark')}
            >
              <i class="fa-solid fa-moon fa-lg text-accent"></i>
              <span class="small fw-semibold">Dark Mode</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Accent Presets -->
      <div class="mb-4">
        <div class="text-uppercase fw-bold text-ink-muted mb-2" style="font-size: 0.7rem; letter-spacing: 0.08em;">
          Warna Aksen
        </div>
        <div class="d-flex flex-column gap-2">
          {#each ACCENT_PRESETS as preset (preset.id)}
            <button
              type="button"
              class="accent-swatch"
              class:active={uiState.accent === preset.id}
              onclick={() => {
                setAccent(preset.id);
                showToast(`Aksen diubah ke ${preset.label}.`, 'info', 2000);
              }}
            >
              <span class="accent-dot" style="background: {preset.hex};">
                {#if uiState.accent === preset.id}
                  <i class="fa-solid fa-check"></i>
                {/if}
              </span>
              <div class="flex-grow-1 lh-sm">
                <div class="fw-semibold small">{preset.label}</div>
                <small class="text-ink-muted" style="font-size: 0.72rem;">{preset.desc}</small>
              </div>
              <span class="small text-ink-muted tabular-nums" style="font-size: 0.7rem;">{preset.hex}</span>
            </button>
          {/each}
        </div>
      </div>
    </div>

    <div class="ap-modal-footer justify-content-between">
      <button type="button" class="btn btn-surface btn-sm px-3" onclick={resetThemePrefs}>
        <i class="fa-solid fa-rotate-left me-1"></i> Reset Default
      </button>
      <button type="button" class="btn btn-primary btn-sm px-3" onclick={() => (uiState.showCustomizer = false)}>
        Selesai
      </button>
    </div>
  </aside>
{/if}

<!-- Ctrl + K Command Palette (Admin only) -->
{#if appState.isLoggedIn && uiState.showCommandPalette}
  <div
    class="ap-modal-backdrop align-items-start pt-5"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) {
        uiState.showCommandPalette = false;
        cmdQuery = '';
      }
    }}
  >
    <div class="cmd-palette mt-4" role="dialog" aria-modal="true" aria-label="Pencarian Cepat">
      <div class="p-3 border-bottom d-flex align-items-center gap-2" style="border-color: var(--border) !important;">
        <i class="fa-solid fa-magnifying-glass text-ink-muted ms-1"></i>
        <input
          bind:this={cmdInputEl}
          type="text"
          class="form-control border-0 bg-transparent shadow-none p-1"
          placeholder="Cari halaman admin atau nama warga aktif..."
          bind:value={cmdQuery}
        />
        <span class="ap-kbd">ESC</span>
      </div>

      <div class="p-3 overflow-y-auto" style="max-height: 60vh;">
        <div class="text-uppercase fw-bold text-ink-muted px-2 mb-1" style="font-size: 0.68rem; letter-spacing: 0.08em;">
          Navigasi Halaman
        </div>
        {#if filteredPages.length === 0}
          <div class="text-ink-muted small px-2 py-2">Tidak ada halaman yang cocok.</div>
        {:else}
          <div class="d-flex flex-column gap-1 mb-3">
            {#each filteredPages as page (page.id)}
              <button type="button" class="cmd-item" onclick={() => jumpToPage(page.id)}>
                <div class="d-flex align-items-center gap-3">
                  <span class="ap-kpi-icon accent" style="width: 34px; height: 34px; font-size: 0.85rem;">
                    <i class="fa-solid {page.icon}"></i>
                  </span>
                  <div>
                    <div class="fw-semibold small">{page.label}</div>
                    <div class="text-ink-muted" style="font-size: 0.75rem;">{page.desc}</div>
                  </div>
                </div>
                <i class="fa-solid fa-arrow-turn-down fa-rotate-90 text-ink-muted small"></i>
              </button>
            {/each}
          </div>
        {/if}

        <div class="text-uppercase fw-bold text-ink-muted px-2 mb-1" style="font-size: 0.68rem; letter-spacing: 0.08em;">
          Warga Aktif ({filteredWarga.length})
        </div>
        {#if filteredWarga.length === 0}
          <div class="text-ink-muted small px-2 py-2">Tidak ada warga aktif yang cocok.</div>
        {:else}
          <div class="d-flex flex-column gap-1">
            {#each filteredWarga as w (w.id_warga)}
              <button type="button" class="cmd-item" onclick={() => jumpToPage('warga')}>
                <div class="d-flex align-items-center gap-3">
                  <span class="ap-avatar" style="width: 32px; height: 32px; font-size: 0.78rem;">
                    {w.nama.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <div class="fw-semibold small">{w.nama}</div>
                    <div class="text-ink-muted" style="font-size: 0.74rem;">
                      Rumah {w.no_rumah} • {w.posisi_keluarga}
                    </div>
                  </div>
                </div>
                <span class="ap-badge ap-badge-neutral">{w.no_rumah}</span>
              </button>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<!-- Custom Confirm Dialog -->
{#if uiState.confirmDialog}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) closeConfirm();
    }}
  >
    <div class="ap-modal-card" style="max-width: 420px;" role="alertdialog" aria-modal="true">
      <div class="ap-modal-body text-center pt-4">
        <div
          class="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle"
          style="width: 54px; height: 54px; background: {uiState.confirmDialog.variant === 'danger'
            ? 'var(--rose-soft)'
            : 'var(--accent-soft)'}; color: {uiState.confirmDialog.variant === 'danger'
            ? 'var(--rose)'
            : 'var(--accent)'};"
        >
          <i
            class="fa-solid {uiState.confirmDialog.variant === 'danger'
              ? 'fa-trash-can'
              : 'fa-circle-question'} fa-lg"
          ></i>
        </div>
        <h5 class="fw-bold font-display mb-2">{uiState.confirmDialog.title}</h5>
        <p class="text-ink-secondary small mb-0">{uiState.confirmDialog.message}</p>
      </div>
      <div class="ap-modal-footer justify-content-center">
        <button type="button" class="btn btn-surface px-4" onclick={closeConfirm}>
          {uiState.confirmDialog.cancelText || 'Batal'}
        </button>
        <button
          type="button"
          class="btn {uiState.confirmDialog.variant === 'danger' ? 'btn-danger' : 'btn-primary'} px-4 fw-semibold"
          onclick={confirmProceed}
        >
          {uiState.confirmDialog.confirmText || 'Ya, Lanjutkan'}
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- Non-blocking Toast Stack -->
{#if uiState.toasts.length > 0}
  <div class="toast-stack" aria-live="polite">
    {#each uiState.toasts as t (t.id)}
      <div class="toast-item {t.type}">
        <i class="fa-solid {toastIcon(t.type)} mt-1"></i>
        <div class="small fw-medium flex-grow-1 lh-sm">{t.message}</div>
        <button
          type="button"
          class="btn btn-link p-0 text-ink-muted border-0"
          aria-label="Tutup notifikasi"
          onclick={() => dismissToast(t.id)}
        >
          <i class="fa-solid fa-xmark small"></i>
        </button>
      </div>
    {/each}
  </div>
{/if}
