<script>
  import { appState, saveState, maskNIK, showToast, requestConfirm } from '../store.svelte.js';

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
      showToast(`Data warga "${form.nama}" berhasil diperbarui.`, 'success');
    } else {
      appState.warga.unshift({
        ...form,
        id_warga: 'W-' + String(appState.warga.length + 1).padStart(3, '0')
      });
      showToast(`Warga baru "${form.nama}" berhasil ditambahkan.`, 'success');
    }
    saveState();
    showModal = false;
  }

  function ubahStatus(id, status) {
    const item = appState.warga.find((w) => w.id_warga === id);
    if (item) {
      item.status_warga = status;
      saveState();
      showToast(`Status ${item.nama} diubah menjadi ${status}.`, 'info');
    }
  }

  function hapusWarga(w) {
    requestConfirm({
      title: 'Hapus Data Warga?',
      message: `Data warga "${w.nama}" (Rumah ${w.no_rumah}) akan dihapus permanen dari daftar.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
      onConfirm: () => {
        appState.warga = appState.warga.filter((item) => item.id_warga !== w.id_warga);
        saveState();
        showToast(`Data warga "${w.nama}" telah dihapus.`, 'warning');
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

<!-- Status Pill Tabs -->
<div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
  <div class="ap-tabs">
    {#each ['Aktif', 'Pindah', 'Meninggal'] as tab (tab)}
      {@const count = appState.warga.filter((w) => (w.status_warga || 'Aktif') === tab).length}
      <button type="button" class="ap-tab-btn" class:active={currentTab === tab} onclick={() => (currentTab = tab)}>
        <span>Warga {tab}</span>
        <span class="ap-tab-count tabular-nums">{count}</span>
      </button>
    {/each}
  </div>

  <button type="button" class="btn btn-primary px-3 py-2" onclick={() => openModal()}>
    <i class="fa-solid fa-user-plus me-1"></i> Tambah Warga
  </button>
</div>

<!-- Search Toolbar -->
<div class="ap-card mb-4">
  <div class="p-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
    <div class="input-icon-wrap flex-grow-1" style="max-width: 360px;">
      <i class="fa-solid fa-magnifying-glass"></i>
      <input
        type="text"
        class="form-control"
        placeholder="Cari NIK, nama lengkap, atau no. rumah..."
        bind:value={search}
      />
    </div>
    <span class="small text-ink-muted tabular-nums">
      Menampilkan <b class="text-ink">{filteredWarga.length}</b> warga
    </span>
  </div>
</div>

<!-- Data Table -->
<div class="ap-table-wrap">
  <div class="table-responsive">
    <table class="table ap-table table-hover">
      <thead>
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
            <td class="small text-ink-muted tabular-nums">{maskNIK(w.nik)}</td>
            <td>
              <div class="d-flex align-items-center gap-2">
                <span class="ap-avatar" style="width: 32px; height: 32px; font-size: 0.78rem;">
                  {w.nama.slice(0, 1).toUpperCase()}
                </span>
                <span class="fw-semibold text-ink">{w.nama}</span>
              </div>
            </td>
            <td><span class="ap-badge ap-badge-neutral">{w.no_rumah}</span></td>
            <td class="small text-ink-secondary">{w.jenis_kelamin}</td>
            <td>
              <span class="ap-badge {w.posisi_keluarga === 'Kepala Keluarga' ? 'ap-badge-accent' : 'ap-badge-neutral'}">
                {w.posisi_keluarga}
              </span>
            </td>
            <td class="small text-ink-secondary tabular-nums">{w.no_hp || '-'}</td>
            <td class="text-center text-nowrap">
              <div class="d-inline-flex align-items-center gap-1">
                <button
                  type="button"
                  class="btn-icon-sm"
                  aria-label="Edit {w.nama}"
                  title="Edit"
                  onclick={() => openModal(w)}
                >
                  <i class="fa-solid fa-pen small"></i>
                </button>
                {#if currentTab === 'Aktif'}
                  <button
                    type="button"
                    class="btn-icon-sm warning"
                    aria-label="Tandai {w.nama} Pindah"
                    title="Tandai Pindah"
                    onclick={() => ubahStatus(w.id_warga, 'Pindah')}
                  >
                    <i class="fa-solid fa-truck-moving small"></i>
                  </button>
                {:else}
                  <button
                    type="button"
                    class="btn btn-sm btn-soft-accent py-1 px-2"
                    onclick={() => ubahStatus(w.id_warga, 'Aktif')}
                  >
                    Pulihkan
                  </button>
                {/if}
                <button
                  type="button"
                  class="btn-icon-sm danger"
                  aria-label="Hapus {w.nama}"
                  title="Hapus"
                  onclick={() => hapusWarga(w)}
                >
                  <i class="fa-solid fa-trash small"></i>
                </button>
              </div>
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan="7" class="text-center py-5 text-ink-muted small">
              <i class="fa-regular fa-folder-open fa-lg d-block mb-2"></i>
              Tidak ada data warga pada kategori ini.
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<!-- Glass-Backdrop CRUD Modal -->
{#if showModal}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) showModal = false;
    }}
  >
    <div class="ap-modal-card" role="dialog" aria-modal="true" aria-label="Form Data Warga">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon accent" style="width: 36px; height: 36px;">
            <i class="fa-solid {form.id_warga ? 'fa-user-pen' : 'fa-user-plus'}"></i>
          </span>
          <h5 class="fw-bold font-display mb-0">{form.id_warga ? 'Edit Data Warga' : 'Tambah Warga Baru'}</h5>
        </div>
        <button type="button" class="btn-icon-sm" aria-label="Tutup" onclick={() => (showModal = false)}>
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <form onsubmit={handleSave}>
        <div class="ap-modal-body">
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="wNama">Nama Lengkap</label>
            <input id="wNama" type="text" class="form-control" bind:value={form.nama} required />
          </div>
          <div class="row g-3 mb-3">
            <div class="col-6">
              <label class="form-label small fw-semibold" for="wNik">NIK (16 Digit)</label>
              <input id="wNik" type="text" class="form-control tabular-nums" bind:value={form.nik} />
            </div>
            <div class="col-6">
              <label class="form-label small fw-semibold" for="wRumah">No. Rumah / Blok</label>
              <input id="wRumah" type="text" class="form-control" bind:value={form.no_rumah} required />
            </div>
          </div>
          <div class="row g-3 mb-3">
            <div class="col-6">
              <label class="form-label small fw-semibold" for="wJk">Jenis Kelamin</label>
              <select id="wJk" class="form-select" bind:value={form.jenis_kelamin}>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div class="col-6">
              <label class="form-label small fw-semibold" for="wPosisi">Posisi Keluarga</label>
              <select id="wPosisi" class="form-select" bind:value={form.posisi_keluarga}>
                <option value="Kepala Keluarga">Kepala Keluarga</option>
                <option value="Anggota Keluarga">Anggota Keluarga</option>
              </select>
            </div>
          </div>
          <div class="mb-1">
            <label class="form-label small fw-semibold" for="wHp">No. HP / WhatsApp</label>
            <input id="wHp" type="text" class="form-control tabular-nums" bind:value={form.no_hp} />
          </div>
        </div>
        <div class="ap-modal-footer">
          <button type="button" class="btn btn-surface" onclick={() => (showModal = false)}>Tutup</button>
          <button type="submit" class="btn btn-primary px-4">Simpan Data</button>
        </div>
      </form>
    </div>
  </div>
{/if}
