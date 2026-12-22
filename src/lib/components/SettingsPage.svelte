<script>
  import { createTarifIuran, deleteTarifIuran, updateSettings, updateVisibilitasKeuangan } from '../api.js';
  import {
    appState,
    formatRupiah,
    isSuperAdmin,
    normalizeSettingUi,
    normalizeVisibilitasKeuangan,
    requestConfirm,
    showToast
  } from '../store.svelte.js';

  let savingSettings = $state(false);
  let savingTarif = $state(false);
  let savingVisibilitas = $state(false);

  let canManagePrivacy = $derived(isSuperAdmin());
  let vis = $derived(normalizeVisibilitasKeuangan(appState.settings.visibilitas_keuangan));

  const VISIBILITAS_ITEMS = [
    {
      key: 'saldo_awal',
      label: 'Saldo Awal',
      desc: 'Menampilkan nominal saldo awal kas pada ringkasan saldo di dashboard.'
    },
    {
      key: 'pemasukan_iuran',
      label: 'Pemasukan Iuran',
      desc: 'Menampilkan total pemasukan iuran, target bulanan, dan tooltip grafik pemasukan.'
    },
    {
      key: 'kas_keluar',
      label: 'Kas Keluar',
      desc: 'Menampilkan total pengeluaran kas, rasio keluar, dan daftar pengeluaran publik.'
    },
    {
      key: 'sisa_saldo_kas',
      label: 'Sisa Saldo Kas',
      desc: 'Menampilkan sisa saldo kas berjalan di banner, KPI, Arus Kas, dan portal publik.'
    }
  ];

  let tarifForm = $state({
    berlaku_mulai: new Date().toISOString().slice(0, 10),
    berlaku_sampai: '',
    nominal: 50000,
    keterangan: ''
  });

  async function simpanPengaturan(e) {
    e.preventDefault();
    if (savingSettings) return;
    savingSettings = true;
    try {
      const {
        visibilitas_keuangan: _ignoredVis,
        setting_ui: _ignoredSettingUi,
        ...generalSettings
      } = appState.settings;
      const payload = {
        ...generalSettings,
        nominal_iuran: Number(appState.settings.nominal_iuran || 0)
      };
      const res = await updateSettings(payload);
      if (res?.settings) {
        appState.settings = {
          ...res.settings,
          visibilitas_keuangan: normalizeVisibilitasKeuangan(res.settings.visibilitas_keuangan),
          setting_ui: normalizeSettingUi(res.settings.setting_ui ?? appState.settings.setting_ui)
        };
      }
      showToast('Pengaturan sistem berhasil disimpan!', 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan pengaturan sistem.', 'danger');
    } finally {
      savingSettings = false;
    }
  }

  async function saveVisibilitas(patch, successMessage) {
    if (savingVisibilitas || !canManagePrivacy) return;
    savingVisibilitas = true;
    try {
      const res = await updateVisibilitasKeuangan(patch);
      if (res?.settings) {
        appState.settings = {
          ...res.settings,
          visibilitas_keuangan: normalizeVisibilitasKeuangan(res.settings.visibilitas_keuangan),
          setting_ui: normalizeSettingUi(res.settings.setting_ui ?? appState.settings.setting_ui)
        };
      } else {
        appState.settings.visibilitas_keuangan = normalizeVisibilitasKeuangan({
          ...vis,
          ...patch
        });
      }
      showToast(successMessage || 'Pengaturan visibilitas keuangan berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui visibilitas keuangan.', 'danger');
    } finally {
      savingVisibilitas = false;
    }
  }

  function setAllVisibilitas(visible) {
    saveVisibilitas(
      {
        saldo_awal: visible,
        pemasukan_iuran: visible,
        kas_keluar: visible,
        sisa_saldo_kas: visible
      },
      visible ? 'Semua nominal keuangan kini ditampilkan.' : 'Semua nominal keuangan kini disembunyikan.'
    );
  }

  async function tambahTarif(e) {
    e.preventDefault();
    if (savingTarif) return;
    savingTarif = true;
    try {
      const payload = {
        nominal: Number(tarifForm.nominal || 0),
        berlaku_mulai: tarifForm.berlaku_mulai,
        berlaku_sampai: tarifForm.berlaku_sampai ? tarifForm.berlaku_sampai : null,
        keterangan: tarifForm.keterangan.trim()
      };
      const res = await createTarifIuran(payload);
      if (res?.item) {
        appState.tarifIuran = [res.item, ...appState.tarifIuran];
      }
      tarifForm = {
        berlaku_mulai: new Date().toISOString().slice(0, 10),
        berlaku_sampai: '',
        nominal: Number(appState.settings.nominal_iuran || 50000),
        keterangan: ''
      };
      showToast('Tarif iuran berdasarkan rentang tanggal berhasil ditambahkan.', 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal menambahkan tarif iuran.', 'danger');
    } finally {
      savingTarif = false;
    }
  }

  function hapusTarif(t) {
    const periode = `${t.berlaku_mulai} s/d ${t.berlaku_sampai || 'Seterusnya'}`;
    requestConfirm({
      title: 'Hapus Master Tarif Iuran?',
      message: `Tarif ${formatRupiah(t.nominal)} untuk periode ${periode} akan dihapus secara permanen.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await deleteTarifIuran(t.id);
          appState.tarifIuran = appState.tarifIuran.filter((item) => item.id !== t.id);
          showToast('Master tarif iuran berhasil dihapus.', 'warning');
        } catch (err) {
          showToast(err?.message || 'Gagal menghapus master tarif iuran.', 'danger');
        }
      }
    });
  }
</script>

<div class="row g-4">
  <div class="col-12 col-xl-6">
    <div class="ap-card h-100">
      <div class="ap-card-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon accent" style="width: 36px; height: 36px;">
            <i class="fa-solid fa-sliders"></i>
          </span>
          <div>
            <h6 class="fw-bold font-display text-ink mb-0">Pengaturan Umum & Portal</h6>
            <small class="text-ink-muted">Perubahan otomatis diterapkan ke portal publik & admin</small>
          </div>
        </div>
      </div>

      <div class="ap-card-body">
        <form onsubmit={simpanPengaturan}>
          <div class="row g-3 mb-3">
            <div class="col-12 col-md-6">
              <label class="form-label small fw-semibold" for="sRtName">Nama RT / RW</label>
              <input id="sRtName" type="text" class="form-control" bind:value={appState.settings.rt_name} required />
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label small fw-semibold" for="sIuran">Nominal Iuran Default (Rp)</label>
              <input
                id="sIuran"
                type="number"
                class="form-control tabular-nums"
                min="0"
                bind:value={appState.settings.nominal_iuran}
                required
              />
            </div>
          </div>

          <div class="mb-3">
            <label class="form-label small fw-semibold" for="sSub">Tagline / Subjudul Lingkungan</label>
            <input id="sSub" type="text" class="form-control" bind:value={appState.settings.rt_sub} />
          </div>

          <div class="mb-3">
            <label class="form-label small fw-semibold" for="sHeroTitle">Judul Utama Halaman Depan (Hero)</label>
            <input id="sHeroTitle" type="text" class="form-control" bind:value={appState.settings.hero_title} required />
          </div>

          <div class="mb-4">
            <label class="form-label small fw-semibold" for="sHeroSub">Deskripsi Halaman Depan</label>
            <textarea id="sHeroSub" class="form-control" rows="3" bind:value={appState.settings.hero_subtitle}></textarea>
          </div>

          <div class="d-flex justify-content-end">
            <button type="submit" class="btn btn-primary px-4 py-2 ap-btn-mobile-full" disabled={savingSettings}>
              {#if savingSettings}
                <i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...
              {:else}
                <i class="fa-solid fa-floppy-disk me-1"></i> Simpan Pengaturan
              {/if}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- Master Tarif Iuran (Date-Range Tariff History) -->
  <div class="col-12 col-xl-6">
    <div class="ap-card h-100 d-flex flex-column">
      <div class="ap-card-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon emerald" style="width: 36px; height: 36px;">
            <i class="fa-solid fa-calendar-check"></i>
          </span>
          <div>
            <h6 class="fw-bold font-display text-ink mb-0">Master Tarif Iuran</h6>
            <small class="text-ink-muted">Rentang tanggal tarif otomatis dipakai oleh Ceklist Iuran</small>
          </div>
        </div>
        <span class="ap-badge ap-badge-accent tabular-nums">{appState.tarifIuran.length} Tarif</span>
      </div>

      <div class="ap-card-body border-bottom" style="border-color: var(--border-subtle) !important;">
        <form onsubmit={tambahTarif}>
          <div class="row g-2 mb-2">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="tMulai">Berlaku Mulai</label>
              <input id="tMulai" type="date" class="form-control form-control-sm" bind:value={tarifForm.berlaku_mulai} required />
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="tSampai">Berlaku Sampai <span class="text-ink-muted fw-normal">(Opsional)</span></label>
              <input id="tSampai" type="date" class="form-control form-control-sm" bind:value={tarifForm.berlaku_sampai} />
            </div>
          </div>
          <div class="row g-2 align-items-end">
            <div class="col-12 col-sm-5">
              <label class="form-label small fw-semibold" for="tNominal">Nominal (Rp)</label>
              <input
                id="tNominal"
                type="number"
                class="form-control form-control-sm tabular-nums"
                min="1"
                bind:value={tarifForm.nominal}
                required
              />
            </div>
            <div class="col-12 col-sm-7">
              <label class="form-label small fw-semibold" for="tKet">Keterangan</label>
              <div class="d-flex flex-column flex-sm-row gap-2">
                <input
                  id="tKet"
                  type="text"
                  class="form-control form-control-sm"
                  placeholder="Contoh: Tarif 2026"
                  bind:value={tarifForm.keterangan}
                />
                <button type="submit" class="btn btn-primary btn-sm text-nowrap px-3" disabled={savingTarif}>
                  {#if savingTarif}
                    <i class="fa-solid fa-spinner fa-spin"></i>
                  {:else}
                    <i class="fa-solid fa-plus me-1"></i> Tambah
                  {/if}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>

      <div class="table-responsive flex-grow-1">
        <table class="table ap-table table-hover mb-0">
          <thead>
            <tr>
              <th>Periode Berlaku</th>
              <th class="text-end">Nominal</th>
              <th>Keterangan</th>
              <th class="text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {#each appState.tarifIuran as t (t.id)}
              <tr>
                <td class="small tabular-nums text-nowrap">
                  <div class="fw-semibold text-ink">{t.berlaku_mulai}</div>
                  <small class="text-ink-muted">s/d {t.berlaku_sampai || 'Berlaku Seterusnya'}</small>
                </td>
                <td class="text-end fw-bold text-success tabular-nums text-nowrap">
                  {formatRupiah(t.nominal)}
                </td>
                <td class="small text-ink-secondary">
                  <div>{t.keterangan || t.nama_iuran || '-'}</div>
                  {#if t.aktif}
                    <span class="ap-badge ap-badge-success" style="font-size: 0.64rem; padding: 0.1rem 0.42rem;">Aktif</span>
                  {:else}
                    <span class="ap-badge ap-badge-neutral" style="font-size: 0.64rem; padding: 0.1rem 0.42rem;">Nonaktif</span>
                  {/if}
                </td>
                <td class="text-center">
                  <button
                    type="button"
                    class="btn-icon-sm danger"
                    aria-label="Hapus tarif {t.berlaku_mulai}"
                    title="Hapus Tarif"
                    onclick={() => hapusTarif(t)}
                  >
                    <i class="fa-solid fa-trash small"></i>
                  </button>
                </td>
              </tr>
            {:else}
              <tr>
                <td colspan="4" class="text-center py-4 text-ink-muted small">
                  Belum ada master tarif iuran terdaftar.
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  {#if canManagePrivacy}
    <div class="col-12">
      <div class="ap-card">
        <div class="ap-card-header flex-wrap gap-2">
          <div class="d-flex align-items-center gap-2">
            <span class="ap-kpi-icon rose" style="width: 36px; height: 36px;">
              <i class="fa-solid fa-shield-halved"></i>
            </span>
            <div>
              <div class="d-flex align-items-center flex-wrap gap-2">
                <h6 class="fw-bold font-display text-ink mb-0">Privasi & Visibilitas Keuangan</h6>
                <span class="ap-badge ap-badge-warning">Khusus Super Admin</span>
              </div>
              <small class="text-ink-muted">
                Kontrol nominal keuangan sensitif yang ditampilkan di Dashboard, Arus Kas, dan Portal Publik
              </small>
            </div>
          </div>

          <div class="d-flex flex-wrap gap-2">
            <button
              type="button"
              class="btn btn-soft-accent btn-sm px-3"
              disabled={savingVisibilitas}
              onclick={() => setAllVisibilitas(true)}
            >
              <i class="fa-solid fa-eye me-1"></i> Tampilkan Semua
            </button>
            <button
              type="button"
              class="btn btn-surface btn-sm px-3"
              disabled={savingVisibilitas}
              onclick={() => setAllVisibilitas(false)}
            >
              <i class="fa-solid fa-eye-slash me-1"></i> Sembunyikan Semua
            </button>
          </div>
        </div>

        <div class="ap-card-body">
          <div class="row g-3">
            {#each VISIBILITAS_ITEMS as item (item.key)}
              <div class="col-12 col-md-6">
                <div class="ap-well p-3 h-100 d-flex align-items-start justify-content-between gap-3">
                  <div class="min-w-0">
                    <label class="fw-semibold small text-ink mb-1 d-block" for="vis-{item.key}">
                      {item.label}
                    </label>
                    <small class="text-ink-muted d-block">{item.desc}</small>
                  </div>
                  <div class="form-check form-switch m-0 pt-1">
                    <input
                      id="vis-{item.key}"
                      class="form-check-input"
                      type="checkbox"
                      role="switch"
                      checked={vis[item.key]}
                      disabled={savingVisibilitas}
                      onchange={(e) => {
                        const checked = e.currentTarget.checked;
                        saveVisibilitas(
                          { [item.key]: checked },
                          `${item.label} ${checked ? 'ditampilkan' : 'disembunyikan'}.`
                        );
                      }}
                    />
                  </div>
                </div>
              </div>
            {/each}
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>
