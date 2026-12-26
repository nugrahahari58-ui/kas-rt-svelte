<script>
  import { goto } from '$app/navigation';
  import { updateSettingUi } from '../api.js';
  import {
    appState,
    isSuperAdmin,
    normalizeSettingUi,
    setSettingUi,
    showToast
  } from '../store.svelte.js';

  let saving = $state(false);
  let canManageUi = $derived(isSuperAdmin());
  let settingUi = $derived(normalizeSettingUi(appState.settings?.setting_ui));
  let visibleCardArusKas = $derived(settingUi.visible_card_arus_kas);
  let tampilkanPengurusCeklist = $derived(settingUi.tampilkan_pengurus_ceklist);

  const AFFECTED_ELEMENTS = [
    {
      icon: 'fa-wallet',
      label: 'Card Saldo Kas Terbuka di Hero (Desktop & Mobile)',
      desc: 'Ringkasan saldo berjalan, pemasukan, dan pengeluaran pada bagian atas portal.'
    },
    {
      icon: 'fa-arrow-pointer',
      label: 'Tombol CTA "Lihat Transparansi Kas" di Hero',
      desc: 'Digantikan oleh fokus tombol Ajukan Surat & Lihat Inventaris Aset.'
    },
    {
      icon: 'fa-coins',
      label: 'Card Arus Keuangan Kas RT di Seksi Transparansi',
      desc: 'Disembunyikan total sehingga Card Inventaris Aset melebar penuh (full-width).'
    },
    {
      icon: 'fa-shield-halved',
      label: 'Redaksi Data Nominal Publik (API Bootstrap)',
      desc: 'Payload publik GET /api/bootstrap/public tidak mengirim nominal kas saat OFF.'
    }
  ];

  const TOGGLE_MESSAGES = {
    visible_card_arus_kas: {
      on: 'Card Arus Kas kini ditampilkan di Portal Publik.',
      off: 'Card Arus Kas kini disembunyikan dari Portal Publik.'
    },
    tampilkan_pengurus_ceklist: {
      on: 'Kepala Keluarga kategori Pengurus kini ditampilkan di Ceklist Iuran.',
      off: 'Kepala Keluarga kategori Pengurus kini disembunyikan dari Ceklist Iuran.'
    }
  };

  async function handleToggle(key, nextValue) {
    if (saving || !canManageUi) return;

    const prevValue = settingUi[key];
    saving = true;
    setSettingUi({ [key]: nextValue });

    try {
      const res = await updateSettingUi({ [key]: nextValue });
      const resolved = normalizeSettingUi(
        res?.setting_ui ?? res?.settings?.setting_ui ?? { [key]: nextValue },
        settingUi
      );
      setSettingUi(resolved);
      const msg =
        TOGGLE_MESSAGES[key]?.[resolved[key] ? 'on' : 'off'] || 'Pengaturan UI berhasil diperbarui.';
      showToast(msg, 'success');
    } catch (err) {
      setSettingUi({ [key]: prevValue });
      showToast(err?.message || 'Gagal memperbarui pengaturan Setting UI.', 'danger');
    } finally {
      saving = false;
    }
  }
</script>

{#if !canManageUi}
  <div class="row justify-content-center py-4">
    <div class="col-12 col-md-8 col-lg-6">
      <div class="ap-card text-center p-4 p-sm-5">
        <div
          class="ap-kpi-icon rose mx-auto mb-3"
          style="width: 56px; height: 56px; font-size: 1.4rem; border-radius: 16px;"
        >
          <i class="fa-solid fa-lock"></i>
        </div>
        <span class="ap-badge ap-badge-danger mb-2">Khusus Super Admin</span>
        <h5 class="fw-bold font-display text-ink mb-2">Akses Terbatas</h5>
        <p class="text-ink-secondary small mb-4">
          Halaman <strong>Setting UI</strong> hanya dapat diakses oleh akun dengan peran
          <strong>Super Admin</strong> untuk mengatur visibilitas komponen portal publik.
        </p>
        <button
          type="button"
          class="btn btn-primary px-4 py-2 ap-btn-mobile-full"
          onclick={() => goto('/dashboard')}
        >
          <i class="fa-solid fa-arrow-left me-2"></i>Kembali ke Dashboard
        </button>
      </div>
    </div>
  </div>
{:else}
  <div class="row g-4">
    <!-- Main Control Card -->
    <div class="col-12 col-xl-7">
      <div class="ap-card h-100">
        <div class="ap-card-header flex-wrap gap-2">
          <div class="d-flex align-items-center gap-2 min-w-0">
            <span class="ap-kpi-icon accent" style="width: 38px; height: 38px;">
              <i class="fa-solid fa-display"></i>
            </span>
            <div class="min-w-0">
              <div class="d-flex align-items-center flex-wrap gap-2">
                <h6 class="fw-bold font-display text-ink mb-0">Pengaturan Tampilan Portal Publik</h6>
                <span class="ap-badge ap-badge-warning">Khusus Super Admin</span>
              </div>
              <small class="text-ink-muted d-block">
                Atur komponen keuangan yang tampil atau disembunyikan di halaman publik
              </small>
            </div>
          </div>

          <span class="ap-badge {visibleCardArusKas ? 'ap-badge-success' : 'ap-badge-danger'}">
            <i class="fa-solid {visibleCardArusKas ? 'fa-eye' : 'fa-eye-slash'}"></i>
            {visibleCardArusKas ? 'ON — Tampil di Portal Publik' : 'OFF — Disembunyikan dari Portal Publik'}
          </span>
        </div>

        <div class="ap-card-body">
          <!-- Toggle Control Well -->
          <div class="ap-well p-3 p-sm-4 mb-4">
            <div class="d-flex align-items-start justify-content-between gap-3">
              <div class="min-w-0">
                <div class="d-flex align-items-center flex-wrap gap-2 mb-1">
                  <label
                    class="fw-bold font-display text-ink mb-0"
                    for="toggleVisibleCardArusKas"
                    style="cursor: pointer;"
                  >
                    Visible Card Arus Kas
                  </label>
                  <span
                    class="ap-badge {visibleCardArusKas ? 'ap-badge-success' : 'ap-badge-neutral'}"
                    style="font-size: 0.68rem; padding: 0.16rem 0.52rem;"
                  >
                    {visibleCardArusKas ? 'ON' : 'OFF'}
                  </span>
                  {#if saving}
                    <span class="small text-accent fw-medium">
                      <i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...
                    </span>
                  {/if}
                </div>
                <p class="small text-ink-secondary mb-0">
                  Aktifkan (<strong>ON</strong>) untuk menampilkan card saldo dan arus kas di halaman depan warga.
                  Matikan (<strong>OFF</strong>) untuk menyembunyikan seluruh card nominal kas beserta data API publiknya.
                </p>
              </div>

              <div class="form-check form-switch m-0 pt-1 flex-shrink-0">
                <input
                  id="toggleVisibleCardArusKas"
                  class="form-check-input"
                  style="width: 3rem; height: 1.55rem; cursor: pointer;"
                  type="checkbox"
                  role="switch"
                  aria-label="Visible Card Arus Kas di Portal Publik"
                  checked={visibleCardArusKas}
                  disabled={saving}
                  onchange={(e) => handleToggle('visible_card_arus_kas', e.currentTarget.checked)}
                />
              </div>
            </div>
          </div>

          <!-- Affected Elements List -->
          <div class="mb-3">
            <div class="small fw-semibold text-ink mb-2">
              Komponen yang dikontrol oleh toggle ini:
            </div>
            <div class="d-flex flex-column gap-2">
              {#each AFFECTED_ELEMENTS as item (item.label)}
                <div class="ap-well p-3 d-flex align-items-start justify-content-between gap-3">
                  <div class="d-flex align-items-start gap-2 min-w-0">
                    <span
                      class="ap-kpi-icon {visibleCardArusKas ? 'emerald' : 'rose'} flex-shrink-0"
                      style="width: 32px; height: 32px; font-size: 0.82rem; border-radius: 9px;"
                    >
                      <i class="fa-solid {item.icon}"></i>
                    </span>
                    <div class="min-w-0">
                      <div class="small fw-semibold text-ink">{item.label}</div>
                      <small class="text-ink-muted d-block">{item.desc}</small>
                    </div>
                  </div>
                  <span
                    class="ap-badge {visibleCardArusKas ? 'ap-badge-success' : 'ap-badge-neutral'} flex-shrink-0"
                    style="font-size: 0.66rem;"
                  >
                    {visibleCardArusKas ? 'Tampil' : 'Tersembunyi'}
                  </span>
                </div>
              {/each}
            </div>
          </div>

          <div
            class="d-flex align-items-start gap-2 p-3 rounded-3 small"
            style="background: var(--accent-soft); color: var(--ink-primary);"
          >
            <i class="fa-solid fa-circle-info text-accent mt-1 flex-shrink-0"></i>
            <div>
              <strong>Catatan Admin:</strong> Pengaturan ini hanya memengaruhi <strong>Portal Publik</strong>.
              Data keuangan di Panel Pengurus (Dashboard &amp; Arus Kas) tetap tampil normal bagi pengurus yang login.
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Live Preview Indicator Card -->
    <div class="col-12 col-xl-5">
      <div class="ap-card h-100 d-flex flex-column">
        <div class="ap-card-header flex-wrap gap-2">
          <div class="d-flex align-items-center gap-2">
            <span class="ap-kpi-icon emerald" style="width: 36px; height: 36px;">
              <i class="fa-solid fa-window-maximize"></i>
            </span>
            <div>
              <h6 class="fw-bold font-display text-ink mb-0">Pratinjau Tata Letak Publik</h6>
              <small class="text-ink-muted">Simulasi tampilan Portal Publik saat ini</small>
            </div>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn-soft-accent btn-sm px-3"
          >
            <i class="fa-solid fa-arrow-up-right-from-square me-1"></i>Portal Publik
          </a>
        </div>

        <div class="ap-card-body flex-grow-1 d-flex flex-column gap-3">
          <!-- Simulated Hero -->
          <div
            class="rounded-4 p-3 text-white"
            style="background: var(--accent-gradient);"
          >
            <div class="d-flex align-items-center justify-content-between mb-2">
              <span class="badge rounded-pill" style="background: rgba(255,255,255,0.2); font-size: 0.66rem;">
                Hero Portal Publik
              </span>
              <span class="small opacity-75" style="font-size: 0.68rem;">
                {visibleCardArusKas ? '2 Kolom' : 'Fokus Layanan'}
              </span>
            </div>

            <div class="row g-2 align-items-center">
              <div class={visibleCardArusKas ? 'col-7' : 'col-12'}>
                <div class="fw-bold small mb-1">{appState.settings.rt_name || 'Portal RT/RW'}</div>
                <div class="d-flex flex-wrap gap-1 mt-2">
                  {#if visibleCardArusKas}
                    <span class="badge bg-white text-dark" style="font-size: 0.64rem;">
                      Lihat Transparansi Kas
                    </span>
                    <span
                      class="badge text-white"
                      style="background: rgba(255,255,255,0.22); font-size: 0.64rem;"
                    >
                      Ajukan Surat
                    </span>
                  {:else}
                    <span class="badge bg-white text-dark" style="font-size: 0.64rem;">
                      Ajukan Surat
                    </span>
                    <span
                      class="badge text-white"
                      style="background: rgba(255,255,255,0.22); font-size: 0.64rem;"
                    >
                      Lihat Inventaris Aset
                    </span>
                  {/if}
                </div>
              </div>

              {#if visibleCardArusKas}
                <div class="col-5">
                  <div
                    class="p-2 rounded-3"
                    style="background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.24);"
                  >
                    <div class="opacity-75" style="font-size: 0.62rem;">Saldo Kas Terbuka</div>
                    <div class="fw-bold" style="font-size: 0.78rem;">Rp •••••••</div>
                  </div>
                </div>
              {/if}
            </div>
          </div>

          <!-- Simulated Transparansi Section -->
          <div class="ap-well p-3 flex-grow-1">
            <div class="d-flex align-items-center justify-content-between mb-2">
              <span class="small fw-semibold text-ink">
                {visibleCardArusKas ? 'Seksi Keuangan & Inventaris Aset' : 'Seksi Inventaris Aset'}
              </span>
              <span class="ap-badge ap-badge-neutral" style="font-size: 0.64rem;">
                {visibleCardArusKas ? 'Grid 6 + 6' : 'Full Width (12)'}
              </span>
            </div>

            <div class="row g-2">
              {#if visibleCardArusKas}
                <div class="col-6">
                  <div
                    class="p-3 rounded-3 h-100 border"
                    style="background: var(--bg-surface); border-color: var(--accent) !important;"
                  >
                    <div class="d-flex align-items-center gap-1 small fw-semibold text-accent mb-1">
                      <i class="fa-solid fa-coins"></i>
                      <span>Arus Keuangan Kas RT</span>
                    </div>
                    <small class="text-ink-muted d-block" style="font-size: 0.7rem;">
                      Saldo, Pemasukan, Pengeluaran &amp; Riwayat
                    </small>
                  </div>
                </div>
              {/if}

              <div class={visibleCardArusKas ? 'col-6' : 'col-12'}>
                <div
                  class="p-3 rounded-3 h-100 border"
                  style="background: var(--bg-surface); border-color: var(--border) !important;"
                >
                  <div class="d-flex align-items-center justify-content-between gap-1 mb-1">
                    <span class="d-flex align-items-center gap-1 small fw-semibold text-ink">
                      <i class="fa-solid fa-boxes-stacked text-accent"></i>
                      <span>Inventaris Aset RT/RW</span>
                    </span>
                    {#if !visibleCardArusKas}
                      <span class="ap-badge ap-badge-success" style="font-size: 0.62rem;">Full Width</span>
                    {/if}
                  </div>
                  <small class="text-ink-muted d-block" style="font-size: 0.7rem;">
                    Tabel ketersediaan barang &amp; status peminjaman warga
                  </small>
                </div>
              </div>
            </div>

            {#if !visibleCardArusKas}
              <div class="mt-2 small text-ink-muted d-flex align-items-center gap-1" style="font-size: 0.72rem;">
                <i class="fa-solid fa-eye-slash text-danger"></i>
                <span>Card Arus Keuangan Kas RT disembunyikan dari halaman publik.</span>
              </div>
            {/if}
          </div>
        </div>
      </div>
    </div>

    <!-- Ceklist Iuran Admin Control Card -->
    <div class="col-12">
      <div class="ap-card">
        <div class="ap-card-header flex-wrap gap-2">
          <div class="d-flex align-items-center gap-2 min-w-0">
            <span class="ap-kpi-icon indigo" style="width: 38px; height: 38px;">
              <i class="fa-solid fa-list-check"></i>
            </span>
            <div class="min-w-0">
              <div class="d-flex align-items-center flex-wrap gap-2">
                <h6 class="fw-bold font-display text-ink mb-0">Ceklist Iuran Admin</h6>
                <span class="ap-badge ap-badge-warning">Khusus Super Admin</span>
              </div>
              <small class="text-ink-muted d-block">
                Atur tampilan baris warga kategori Pengurus di halaman Ceklist Iuran
              </small>
            </div>
          </div>

          <span class="ap-badge {tampilkanPengurusCeklist ? 'ap-badge-success' : 'ap-badge-neutral'}">
            <i class="fa-solid {tampilkanPengurusCeklist ? 'fa-eye' : 'fa-eye-slash'}"></i>
            {tampilkanPengurusCeklist ? 'ON — Pengurus Ditampilkan' : 'OFF — Pengurus Disembunyikan'}
          </span>
        </div>

        <div class="ap-card-body">
          <div class="ap-well p-3 p-sm-4">
            <div class="d-flex align-items-start justify-content-between gap-3">
              <div class="min-w-0">
                <div class="d-flex align-items-center flex-wrap gap-2 mb-1">
                  <label
                    class="fw-bold font-display text-ink mb-0"
                    for="toggleTampilkanPengurusCeklist"
                    style="cursor: pointer;"
                  >
                    Tampilkan Pengurus di Ceklist Iuran
                  </label>
                  <span
                    class="ap-badge {tampilkanPengurusCeklist ? 'ap-badge-success' : 'ap-badge-neutral'}"
                    style="font-size: 0.68rem; padding: 0.16rem 0.52rem;"
                  >
                    {tampilkanPengurusCeklist ? 'ON' : 'OFF'}
                  </span>
                  {#if saving}
                    <span class="small text-accent fw-medium">
                      <i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...
                    </span>
                  {/if}
                </div>
                <p class="small text-ink-secondary mb-0">
                  Aktifkan (<strong>ON</strong>) agar Kepala Keluarga berkategori <strong>Pengurus</strong> tetap
                  tampil di tabel Ceklist Iuran dengan badge <strong>Pengurus</strong> (tetap <em>Bebas Iuran</em> tanpa
                  checkbox pembayaran). Matikan (<strong>OFF</strong>) untuk menyembunyikan Pengurus secara default
                  (tetap dapat ditampilkan sementara lewat tombol <em>Tampilkan Bebas Iuran / Kosong</em>).
                </p>
              </div>

              <div class="form-check form-switch m-0 pt-1 flex-shrink-0">
                <input
                  id="toggleTampilkanPengurusCeklist"
                  class="form-check-input"
                  style="width: 3rem; height: 1.55rem; cursor: pointer;"
                  type="checkbox"
                  role="switch"
                  aria-label="Tampilkan Pengurus di Ceklist Iuran"
                  checked={tampilkanPengurusCeklist}
                  disabled={saving}
                  onchange={(e) => handleToggle('tampilkan_pengurus_ceklist', e.currentTarget.checked)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
