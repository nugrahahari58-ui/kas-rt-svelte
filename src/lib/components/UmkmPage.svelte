<script>
  import { appState, saveState } from '../store.svelte.js';

  let showModal = $state(false);
  let form = $state({ nama_pemilik: '', nama_usaha: '', kategori_usaha: 'Kuliner / Makanan & Minuman', deskripsi: '', no_hp: '', alamat_lokasi: '', status: 'Aktif' });

  function saveUmkm(e) {
    e.preventDefault();
    appState.umkm.unshift({
      ...form,
      id_umkm: 'UMKM-' + String(appState.umkm.length + 1).padStart(3, '0')
    });
    saveState();
    showModal = false;
  }

  function hapus(id) {
    if (confirm('Hapus data UMKM ini?')) {
      appState.umkm = appState.umkm.filter((u) => u.id_umkm !== id);
      saveState();
    }
  }
</script>

<div class="d-flex justify-content-between align-items-center mb-3">
  <h6 class="fw-bold mb-0">Direktori UMKM Warga</h6>
  <button class="btn btn-primary btn-sm" onclick={() => (showModal = true)}>
    <i class="fa-solid fa-plus me-1"></i> Tambah UMKM
  </button>
</div>

<div class="row g-3">
  {#each appState.umkm as u (u.id_umkm)}
    <div class="col-12 col-md-6 col-lg-4">
      <div class="card border-0 shadow-sm rounded-3 h-100 p-3">
        <div class="d-flex justify-content-between align-items-start mb-2">
          <span class="badge bg-primary-subtle text-primary">{u.kategori_usaha}</span>
          <button class="btn btn-sm btn-link text-danger p-0" onclick={() => hapus(u.id_umkm)}><i class="fa-solid fa-trash"></i></button>
        </div>
        <h6 class="fw-bold mb-1">{u.nama_usaha}</h6>
        <p class="small text-muted mb-2">{u.deskripsi}</p>
        <div class="small text-secondary mt-auto">{u.nama_pemilik} • {u.alamat_lokasi}</div>
      </div>
    </div>
  {/each}
</div>

{#if showModal}
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content border-0 shadow">
        <div class="modal-header">
          <h5 class="modal-title fw-bold">Tambah Usaha UMKM</h5>
          <button type="button" class="btn-close" onclick={() => (showModal = false)}></button>
        </div>
        <form onsubmit={saveUmkm}>
          <div class="modal-body">
            <div class="mb-2">
              <label class="form-label small fw-semibold">Nama Usaha</label>
              <input type="text" class="form-control" bind:value={form.nama_usaha} required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">Nama Pemilik</label>
              <input type="text" class="form-control" bind:value={form.nama_pemilik} required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">Alamat / Blok</label>
              <input type="text" class="form-control" bind:value={form.alamat_lokasi} required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">Deskripsi</label>
              <textarea class="form-control" rows="2" bind:value={form.deskripsi}></textarea>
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
