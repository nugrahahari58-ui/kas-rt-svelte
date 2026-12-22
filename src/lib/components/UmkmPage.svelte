<script>
  import { createUmkm, deleteUmkm } from '../api.js';
  import { appState, showToast, requestConfirm } from '../store.svelte.js';

  let showModal = $state(false);
  let saving = $state(false);
  let form = $state({
    nama_pemilik: '',
    nama_usaha: '',
    kategori_usaha: 'Kuliner / Makanan & Minuman',
    deskripsi: '',
    no_hp: '',
    alamat_lokasi: '',
    status: 'Aktif'
  });

  function openModal() {
    form = {
      nama_pemilik: '',
      nama_usaha: '',
      kategori_usaha: 'Kuliner / Makanan & Minuman',
      deskripsi: '',
      no_hp: '',
      alamat_lokasi: '',
      status: 'Aktif'
    };
    showModal = true;
  }

  async function saveUmkm(e) {
    e.preventDefault();
    if (saving) return;
    saving = true;
    try {
      const res = await createUmkm({ ...form });
      if (res.item) appState.umkm.unshift(res.item);
      showModal = false;
      showToast(`UMKM "${res.item?.nama_usaha || form.nama_usaha}" berhasil ditambahkan.`, 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal menambahkan UMKM.', 'danger');
    } finally {
      saving = false;
    }
  }

  function hapus(u) {
    const targetId = u.id || u.id_umkm;
    requestConfirm({
      title: 'Hapus Data UMKM?',
      message: `Usaha "${u.nama_usaha}" milik ${u.nama_pemilik} akan dihapus dari direktori warga.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await deleteUmkm(targetId);
          appState.umkm = appState.umkm.filter((item) => (item.id || item.id_umkm) !== targetId);
          showToast(`UMKM "${u.nama_usaha}" telah dihapus.`, 'warning');
        } catch (err) {
          showToast(err?.message || 'Gagal menghapus UMKM.', 'danger');
        }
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
    <h6 class="fw-bold font-display text-ink mb-0">Direktori UMKM Warga</h6>
    <small class="text-ink-muted">{appState.umkm.length} usaha aktif ditampilkan di portal publik</small>
  </div>
  <button type="button" class="btn btn-primary px-3 py-2" onclick={openModal}>
    <i class="fa-solid fa-plus me-1"></i> Tambah UMKM
  </button>
</div>

<div class="row g-3">
  {#each appState.umkm as u (u.id_umkm)}
    <div class="col-12 col-md-6 col-lg-4">
      <div class="ap-card ap-card-hover p-4 h-100 d-flex flex-column">
        <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
          <span class="ap-badge ap-badge-accent">{u.kategori_usaha}</span>
          <button
            type="button"
            class="btn-icon-sm danger"
            aria-label="Hapus {u.nama_usaha}"
            title="Hapus"
            onclick={() => hapus(u)}
          >
            <i class="fa-solid fa-trash small"></i>
          </button>
        </div>
        <h6 class="fw-bold font-display text-ink mb-1">{u.nama_usaha}</h6>
        <p class="small text-ink-secondary mb-3 flex-grow-1">{u.deskripsi || 'Tidak ada deskripsi.'}</p>
        <div
          class="pt-2 border-top d-flex justify-content-between align-items-center small text-ink-muted"
          style="border-color: var(--border-subtle) !important;"
        >
          <span><i class="fa-regular fa-user me-1"></i>{u.nama_pemilik}</span>
          <span class="ap-badge ap-badge-neutral">{u.alamat_lokasi}</span>
        </div>
      </div>
    </div>
  {:else}
    <div class="col-12">
      <div class="ap-card p-5 text-center text-ink-muted small">Belum ada UMKM warga yang terdaftar.</div>
    </div>
  {/each}
</div>

{#if showModal}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) showModal = false;
    }}
  >
    <div class="ap-modal-card" role="dialog" aria-modal="true" aria-label="Tambah Usaha UMKM">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon accent" style="width: 36px; height: 36px;">
            <i class="fa-solid fa-store"></i>
          </span>
          <h5 class="fw-bold font-display mb-0">Tambah Usaha UMKM</h5>
        </div>
        <button type="button" class="btn-icon-sm" aria-label="Tutup" onclick={() => (showModal = false)}>
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <form onsubmit={saveUmkm}>
        <div class="ap-modal-body">
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="uNama">Nama Usaha</label>
            <input id="uNama" type="text" class="form-control" bind:value={form.nama_usaha} required />
          </div>
          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="uPemilik">Nama Pemilik</label>
              <input id="uPemilik" type="text" class="form-control" bind:value={form.nama_pemilik} required />
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="uLokasi">Alamat / Blok</label>
              <input id="uLokasi" type="text" class="form-control" bind:value={form.alamat_lokasi} required />
            </div>
          </div>
          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="uKategori">Kategori Usaha</label>
              <select id="uKategori" class="form-select" bind:value={form.kategori_usaha}>
                <option value="Kuliner / Makanan & Minuman">Kuliner / Makanan & Minuman</option>
                <option value="Jasa / Service">Jasa / Service</option>
                <option value="Retail / Kelontong">Retail / Kelontong</option>
                <option value="Fashion & Kerajinan">Fashion & Kerajinan</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="uHp">No. HP / WhatsApp</label>
              <input id="uHp" type="text" class="form-control tabular-nums" bind:value={form.no_hp} />
            </div>
          </div>
          <div class="mb-1">
            <label class="form-label small fw-semibold" for="uDesk">Deskripsi</label>
            <textarea id="uDesk" class="form-control" rows="2" bind:value={form.deskripsi}></textarea>
          </div>
        </div>
        <div class="ap-modal-footer">
          <button type="button" class="btn btn-surface" disabled={saving} onclick={() => (showModal = false)}>Batal</button>
          <button type="submit" class="btn btn-primary px-4" disabled={saving}>
            {#if saving}
              <i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...
            {:else}
              Simpan UMKM
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}
