<script>
  import { appState, saveState, showToast } from '../store.svelte.js';

  function simpanPengaturan(e) {
    e.preventDefault();
    appState.settings.nominal_iuran = Number(appState.settings.nominal_iuran || 0);
    saveState();
    showToast('Pengaturan sistem berhasil disimpan!', 'success');
  }
</script>

<div class="ap-card" style="max-width: 680px;">
  <div class="ap-card-header">
    <div class="d-flex align-items-center gap-2">
      <span class="ap-kpi-icon accent" style="width: 36px; height: 36px;">
        <i class="fa-solid fa-sliders"></i>
      </span>
      <div>
        <h6 class="fw-bold font-display text-ink mb-0">Pengaturan Umum & Tarif Iuran</h6>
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
          <label class="form-label small fw-semibold" for="sIuran">Nominal Iuran Bulanan Default (Rp)</label>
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
        <button type="submit" class="btn btn-primary px-4 py-2">
          <i class="fa-solid fa-floppy-disk me-1"></i> Simpan Pengaturan
        </button>
      </div>
    </form>
  </div>
</div>
