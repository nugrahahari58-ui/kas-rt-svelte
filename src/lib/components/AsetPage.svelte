<script>
  import { appState, saveState, showToast, requestConfirm } from '../store.svelte.js';

  let showModal = $state(false);
  let form = $state({
    id_aset: '',
    nama_barang: '',
    kategori: 'Peralatan',
    jumlah_total: 1,
    jumlah_tersedia: 1,
    kondisi_fisik: 'Baik',
    keterangan_lokasi: ''
  });

  function openModal() {
    form = {
      id_aset: '',
      nama_barang: '',
      kategori: appState.settings.kategori_aset[0] || 'Peralatan',
      jumlah_total: 1,
      jumlah_tersedia: 1,
      kondisi_fisik: 'Baik',
      keterangan_lokasi: ''
    };
    showModal = true;
  }

  function saveAset(e) {
    e.preventDefault();
    appState.aset.unshift({
      ...form,
      id_aset: 'AST-' + String(appState.aset.length + 1).padStart(3, '0'),
      jumlah_total: Number(form.jumlah_total || 1),
      jumlah_tersedia: Number(form.jumlah_total || 1)
    });
    saveState();
    showModal = false;
    showToast(`Aset "${form.nama_barang}" berhasil ditambahkan.`, 'success');
  }

  function hapusAset(a) {
    requestConfirm({
      title: 'Hapus Aset Inventaris?',
      message: `Barang "${a.nama_barang}" (${a.jumlah_total} unit) akan dihapus dari daftar inventaris RT.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
      onConfirm: () => {
        appState.aset = appState.aset.filter((item) => item.id_aset !== a.id_aset);
        saveState();
        showToast(`Aset "${a.nama_barang}" telah dihapus.`, 'warning');
      }
    });
  }

  $effect(() => {
    function onKey(e) {
      if (e.key === 'Escape' && showModal) showModal = false;
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
</script>

<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
  <div>
    <h6 class="fw-bold font-display text-ink mb-0">Daftar Aset & Inventaris RT</h6>
    <small class="text-ink-muted">Total {appState.aset.length} jenis barang terdaftar</small>
  </div>
  <button type="button" class="btn btn-primary px-3 py-2" onclick={openModal}>
    <i class="fa-solid fa-plus me-1"></i> Tambah Aset
  </button>
</div>

<div class="ap-table-wrap">
  <div class="table-responsive">
    <table class="table ap-table table-hover">
      <thead>
        <tr>
          <th>Nama Barang</th>
          <th>Kategori</th>
          <th style="min-width: 170px;">Ketersediaan</th>
          <th>Kondisi</th>
          <th>Lokasi</th>
          <th class="text-center">Aksi</th>
        </tr>
      </thead>
      <tbody>
        {#each appState.aset as a (a.id_aset)}
          {@const pct = a.jumlah_total > 0 ? Math.round((a.jumlah_tersedia / a.jumlah_total) * 100) : 0}
          <tr>
            <td class="fw-semibold text-ink">{a.nama_barang}</td>
            <td><span class="ap-badge ap-badge-neutral">{a.kategori}</span></td>
            <td>
              <div class="d-flex justify-content-between small tabular-nums mb-1">
                <span class="fw-semibold text-ink">{a.jumlah_tersedia} / {a.jumlah_total} Unit</span>
                <span class="text-ink-muted">{pct}%</span>
              </div>
              <div class="progress rounded-pill" style="height: 6px; background: var(--bg-well);">
                <div
                  class="progress-bar rounded-pill"
                  style="width: {pct}%; background: {a.jumlah_tersedia > 0 ? 'var(--emerald)' : 'var(--amber)'};"
                ></div>
              </div>
            </td>
            <td><span class="ap-badge ap-badge-success">{a.kondisi_fisik}</span></td>
            <td class="small text-ink-secondary">{a.keterangan_lokasi}</td>
            <td class="text-center">
              <button
                type="button"
                class="btn-icon-sm danger"
                aria-label="Hapus {a.nama_barang}"
                title="Hapus"
                onclick={() => hapusAset(a)}
              >
                <i class="fa-solid fa-trash small"></i>
              </button>
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan="6" class="text-center py-5 text-ink-muted small">Belum ada data aset inventaris.</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

{#if showModal}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) showModal = false;
    }}
  >
    <div class="ap-modal-card" role="dialog" aria-modal="true" aria-label="Tambah Aset Baru">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon accent" style="width: 36px; height: 36px;">
            <i class="fa-solid fa-boxes-stacked"></i>
          </span>
          <h5 class="fw-bold font-display mb-0">Tambah Aset Baru</h5>
        </div>
        <button type="button" class="btn-icon-sm" aria-label="Tutup" onclick={() => (showModal = false)}>
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <form onsubmit={saveAset}>
        <div class="ap-modal-body">
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="aNama">Nama Barang</label>
            <input id="aNama" type="text" class="form-control" bind:value={form.nama_barang} required />
          </div>
          <div class="row g-3 mb-3">
            <div class="col-6">
              <label class="form-label small fw-semibold" for="aKat">Kategori</label>
              <select id="aKat" class="form-select" bind:value={form.kategori}>
                {#each appState.settings.kategori_aset as k}<option value={k}>{k}</option>{/each}
              </select>
            </div>
            <div class="col-6">
              <label class="form-label small fw-semibold" for="aJumlah">Jumlah Total</label>
              <input id="aJumlah" type="number" class="form-control tabular-nums" min="1" bind:value={form.jumlah_total} required />
            </div>
          </div>
          <div class="mb-1">
            <label class="form-label small fw-semibold" for="aLokasi">Lokasi Penyimpanan</label>
            <input id="aLokasi" type="text" class="form-control" bind:value={form.keterangan_lokasi} required />
          </div>
        </div>
        <div class="ap-modal-footer">
          <button type="button" class="btn btn-surface" onclick={() => (showModal = false)}>Batal</button>
          <button type="submit" class="btn btn-primary px-4">Simpan Aset</button>
        </div>
      </form>
    </div>
  </div>
{/if}
