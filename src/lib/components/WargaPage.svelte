<script>
  import { appState, saveState, maskNIK } from '../store.svelte.js';

  let currentTab = $state('Aktif');
  let search = $state('');
  let showModal = $state(false);
  let form = $state({
    id_warga: '',
    nik: '',
    nama: '',
    no_rumah: '',
    jenis_kelamin: 'Laki-laki',
    agama: 'Islam',
    posisi_keluarga: 'Kepala Keluarga',
    no_hp: '',
    status_warga: 'Aktif'
  });

  let filteredWarga = $derived(
    appState.warga.filter((w) => {
      const matchTab = (w.status_warga || 'Aktif') === currentTab;
      const q = search.toLowerCase();
      const matchSearch =
        w.nama.toLowerCase().includes(q) ||
        String(w.nik || '').includes(q) ||
        String(w.no_rumah || '').toLowerCase().includes(q);
      return matchTab && matchSearch;
    })
  );

  function openModal(item = null) {
    if (item) {
      form = { ...item };
    } else {
      form = {
        id_warga: '',
        nik: '',
        nama: '',
        no_rumah: '',
        jenis_kelamin: 'Laki-laki',
        agama: 'Islam',
        posisi_keluarga: 'Kepala Keluarga',
        no_hp: '',
        status_warga: 'Aktif'
      };
    }
    showModal = true;
  }

  function handleSave(e) {
    e.preventDefault();
    if (form.id_warga) {
      const idx = appState.warga.findIndex((w) => w.id_warga === form.id_warga);
      if (idx !== -1) appState.warga[idx] = { ...form };
    } else {
      appState.warga.unshift({
        ...form,
        id_warga: 'W-' + String(appState.warga.length + 1).padStart(3, '0')
      });
    }
    saveState();
    showModal = false;
  }

  function ubahStatus(id, status) {
    const item = appState.warga.find((w) => w.id_warga === id);
    if (item) {
      item.status_warga = status;
      saveState();
    }
  }

  function hapusWarga(id) {
    if (confirm('Yakin ingin menghapus data warga ini?')) {
      appState.warga = appState.warga.filter((w) => w.id_warga !== id);
      saveState();
    }
  }
</script>

<div class="d-flex flex-wrap gap-2 mb-3">
  {#each ['Aktif', 'Pindah', 'Meninggal'] as tab}
    <button
      class="btn btn-sm fw-semibold {currentTab === tab ? 'btn-primary' : 'btn-white border'}"
      onclick={() => (currentTab = tab)}
    >
      Warga {tab} ({appState.warga.filter((w) => (w.status_warga || 'Aktif') === tab).length})
    </button>
  {/each}
</div>

<div class="card border-0 shadow-sm rounded-3 mb-4">
  <div class="card-body d-flex flex-wrap justify-content-between align-items-center gap-2">
    <input type="text" class="form-control" style="max-width: 320px;" placeholder="Cari NIK, nama, atau no rumah..." bind:value={search} />
    <button class="btn btn-primary" onclick={() => openModal()}>
      <i class="fa-solid fa-user-plus me-1"></i> Tambah Warga
    </button>
  </div>
</div>

<div class="table-responsive bg-white rounded-3 shadow-sm">
  <table class="table align-middle table-hover mb-0">
    <thead class="table-light">
      <tr>
        <th>NIK</th>
        <th>Nama Lengkap</th>
        <th>No. Rumah</th>
        <th>JK</th>
        <th>Posisi</th>
        <th>No. HP</th>
        <th class="text-center">Aksi</th>
      </tr>
    </thead>
    <tbody>
      {#each filteredWarga as w (w.id_warga)}
        <tr>
          <td class="small text-muted">{maskNIK(w.nik)}</td>
          <td class="fw-bold">{w.nama}</td>
          <td>{w.no_rumah}</td>
          <td>{w.jenis_kelamin}</td>
          <td><span class="badge bg-primary-subtle text-primary">{w.posisi_keluarga}</span></td>
          <td class="small">{w.no_hp || '-'}</td>
          <td class="text-center text-nowrap">
            <button class="btn btn-sm btn-light border text-primary me-1" onclick={() => openModal(w)} title="Edit">
              <i class="fa-solid fa-pen"></i>
            </button>
            {#if currentTab === 'Aktif'}
              <button class="btn btn-sm btn-light border text-warning me-1" onclick={() => ubahStatus(w.id_warga, 'Pindah')} title="Tandai Pindah">
                <i class="fa-solid fa-truck-moving"></i>
              </button>
            {:else}
              <button class="btn btn-sm btn-success me-1" onclick={() => ubahStatus(w.id_warga, 'Aktif')}>Pulihkan</button>
            {/if}
            <button class="btn btn-sm btn-light border text-danger" onclick={() => hapusWarga(w.id_warga)} title="Hapus">
              <i class="fa-solid fa-trash"></i>
            </button>
          </td>
        </tr>
      {:else}
        <tr><td colspan="7" class="text-center py-4 text-muted">Tidak ada data warga.</td></tr>
      {/each}
    </tbody>
  </table>
</div>

{#if showModal}
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content border-0 shadow">
        <div class="modal-header">
          <h5 class="modal-title fw-bold">{form.id_warga ? 'Edit Warga' : 'Tambah Warga Baru'}</h5>
          <button type="button" class="btn-close" onclick={() => (showModal = false)}></button>
        </div>
        <form onsubmit={handleSave}>
          <div class="modal-body">
            <div class="mb-2">
              <label class="form-label small fw-semibold">Nama Lengkap</label>
              <input type="text" class="form-control" bind:value={form.nama} required />
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small fw-semibold">NIK (16 Digit)</label>
                <input type="text" class="form-control" bind:value={form.nik} />
              </div>
              <div class="col-6">
                <label class="form-label small fw-semibold">No. Rumah / Blok</label>
                <input type="text" class="form-control" bind:value={form.no_rumah} required />
              </div>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small fw-semibold">Jenis Kelamin</label>
                <select class="form-select" bind:value={form.jenis_kelamin}>
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>
              <div class="col-6">
                <label class="form-label small fw-semibold">Posisi Keluarga</label>
                <select class="form-select" bind:value={form.posisi_keluarga}>
                  <option value="Kepala Keluarga">Kepala Keluarga</option>
                  <option value="Anggota Keluarga">Anggota Keluarga</option>
                </select>
              </div>
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">No. HP / WhatsApp</label>
              <input type="text" class="form-control" bind:value={form.no_hp} />
            </div>
          </div>
          <div class="modal-footer bg-light">
            <button type="button" class="btn btn-secondary" onclick={() => (showModal = false)}>Tutup</button>
            <button type="submit" class="btn btn-primary">Simpan</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}
