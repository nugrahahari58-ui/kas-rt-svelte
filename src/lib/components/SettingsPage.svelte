<script>
  import { appState, saveState } from '../store.svelte.js';

  function simpanPengaturan(e) {
    e.preventDefault();
    saveState();
    alert('Pengaturan berhasil disimpan!');
  }
</script>

<div class="card border-0 shadow-sm rounded-3" style="max-width: 600px;">
  <div class="card-body p-4">
    <h6 class="fw-bold mb-3"><i class="fa-solid fa-sliders text-primary me-2"></i>Pengaturan Umum & Tarif Iuran</h6>
    <form onsubmit={simpanPengaturan}>
      <div class="mb-3">
        <label class="form-label small fw-semibold">Nama RT / RW</label>
        <input type="text" class="form-control" bind:value={appState.settings.rt_name} required />
      </div>
      <div class="mb-3">
        <label class="form-label small fw-semibold">Nominal Iuran Bulanan Default (Rp)</label>
        <input type="number" class="form-control" bind:value={appState.settings.nominal_iuran} required />
      </div>
      <div class="mb-3">
        <label class="form-label small fw-semibold">Deskripsi Halaman Depan</label>
        <textarea class="form-control" rows="3" bind:value={appState.settings.hero_subtitle}></textarea>
      </div>
      <button type="submit" class="btn btn-primary">
        <i class="fa-solid fa-floppy-disk me-1"></i> Simpan Pengaturan
      </button>
    </form>
  </div>
</div>
