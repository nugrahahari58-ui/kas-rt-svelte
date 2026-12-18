<script>
  import { appState, saveState } from '../store.svelte.js';

  let showModal = $state(false);
  let form = $state({ id_aset: '', nama_barang: '', kategori: 'Peralatan', jumlah_total: 1, jumlah_tersedia: 1, kondisi_fisik: 'Baik', keterangan_lokasi: '' });

  function saveAset(e) {
    e.preventDefault();
    appState.aset.unshift({
      ...form,
      id_aset: 'AST-' + String(appState.aset.length + 1).padStart(3, '0'),
      jumlah_tersedia: form.jumlah_total
    });
    saveState();
    showModal = false;
  }

  function hapusAset(id) {
    if (confirm('Hapus aset ini?')) {
      appState.aset = appState.aset.filter((a) => a.id_aset !== id);
      saveState();
    }
  }
</script>

<div class="d-flex justify-content-between align-items-center mb-3">
  <h6 class="fw-bold mb-0">Daftar Aset & Inventaris RT</h6>
  <button class="btn btn-primary btn-sm" onclick={() => (showModal = true)}>
    <i class="fa-solid fa-plus me-1"></i> Tambah Aset
  </button>
</div>

<div class="table-responsive bg-white rounded-3 shadow-sm">
  <table class="table align-middle mb-0">
    <thead class="table-light">
      <tr>
        <th>Nama Barang</th>
        <th>Kategori</th>
        <th>Total / Tersedia</th>
        <th>Kondisi</th>
        <th>Lokasi</th>
        <th class="text-center">Aksi</th>
      </tr>
    </thead>
    <tbody>
      {#each appState.aset as a (a.id_aset)}
        <tr>
          <td class="fw-bold">{a.nama_barang}</td>
          <td><span class="badge bg-light text-dark border">{a.kategori}</span></td>
          <td>{a.jumlah_tersedia} / {a.jumlah_total} Unit</td>
          <td><span class="badge bg-success-subtle text-success">{a.kondisi_fisik}</span></td>
          <td class="small text-muted">{a.keterangan_lokasi}</td>
          <td class="text-center">
            <button class="btn btn-sm btn-light border text-danger" onclick={() => hapusAset(a.id_aset)}>
              <i class="fa-solid fa-trash"></i>
            </button>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

{#if showModal}
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content border-0 shadow">
        <div class="modal-header">
          <h5 class="modal-title fw-bold">Tambah Aset Baru</h5>
          <button type="button" class="btn-close" onclick={() => (showModal = false)}></button>
        </div>
        <form onsubmit={saveAset}>
          <div class="modal-body">
            <div class="mb-2">
              <label class="form-label small fw-semibold">Nama Barang</label>
              <input type="text" class="form-control" bind:value={form.nama_barang} required />
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small fw-semibold">Kategori</label>
                <select class="form-select" bind:value={form.kategori}>
                  {#each appState.settings.kategori_aset as k}<option value={k}>{k}</option>{/each}
                </select>
              </div>
              <div class="col-6">
                <label class="form-label small fw-semibold">Jumlah Total</label>
                <input type="number" class="form-control" min="1" bind:value={form.jumlah_total} required />
              </div>
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">Lokasi Penyimpanan</label>
              <input type="text" class="form-control" bind:value={form.keterangan_lokasi} required />
            </div>
          </div>
          <div class="modal-footer bg-light">
            <button type="button" class="btn btn-secondary" onclick={() => (showModal = false)}>Batal</button>
            <button type="submit" class="btn btn-primary">Simpan</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}
