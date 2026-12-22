<script>
  import { createWarga, deleteWarga, updateWarga, updateWargaStatus } from '../api.js';
  import {
    appState,
    getKategoriIuran,
    getKategoriIuranBadgeClass,
    KATEGORI_IURAN_OPTIONS,
    maskNIK,
    requestConfirm,
    showToast
  } from '../store.svelte.js';

  let currentTab = $state('Aktif');
  let currentKategori = $state('Semua');
  let search = $state('');
  let showModal = $state(false);
  let saving = $state(false);
  let busyId = $state(null);
  let form = $state({
    id: '',
    id_warga: '',
    nik: '',
    nama: '',
    no_rumah: '',
    jenis_kelamin: 'Laki-laki',
    agama: 'Islam',
    posisi_keluarga: 'Kepala Keluarga',
    no_hp: '',
    status_warga: 'Aktif',
    kategori_iuran: 'Aktif',
    keterangan_iuran: ''
  });

  const kategoriFilterTabs = ['Semua', ...KATEGORI_IURAN_OPTIONS.map((opt) => opt.value)];

  let wargaInTab = $derived(appState.warga.filter((w) => (w.status_warga || 'Aktif') === currentTab));

  let kategoriCounts = $derived.by(() => {
    const counts = { Semua: wargaInTab.length, Aktif: 0, Pengurus: 0, 'Tidak Mampu': 0, Kosong: 0 };
    for (const w of wargaInTab) {
      const kat = getKategoriIuran(w);
      if (kat in counts) counts[kat] += 1;
    }
    return counts;
  });

  let filteredWarga = $derived(
    wargaInTab.filter((w) => {
      const matchKategori = currentKategori === 'Semua' || getKategoriIuran(w) === currentKategori;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        String(w.nama || '').toLowerCase().includes(q) ||
        String(w.nik || '').includes(q) ||
        String(w.no_rumah || '').toLowerCase().includes(q) ||
        String(w.keterangan_iuran || '').toLowerCase().includes(q);
      return matchKategori && matchSearch;
    })
  );

  function cleanOptional(val) {
    const trimmed = String(val ?? '').trim();
    return trimmed === '-' || trimmed === '--' ? '' : trimmed;
  }

  function openModal(item = null) {
    if (item) {
      form = {
        ...item,
        nik: cleanOptional(item.nik),
        no_hp: cleanOptional(item.no_hp),
        kategori_iuran: getKategoriIuran(item),
        keterangan_iuran: cleanOptional(item.keterangan_iuran)
      };
    } else {
      form = {
        id: '',
        id_warga: '',
        nik: '',
        nama: '',
        no_rumah: '',
        jenis_kelamin: 'Laki-laki',
        agama: 'Islam',
        posisi_keluarga: 'Kepala Keluarga',
        no_hp: '',
        status_warga: 'Aktif',
        kategori_iuran: 'Aktif',
        keterangan_iuran: ''
      };
    }
    showModal = true;
  }

  async function handleSave(e) {
    e.preventDefault();
    if (saving) return;
    saving = true;
    try {
      const payload = {
        nik: cleanOptional(form.nik),
        nama: form.nama,
        no_rumah: form.no_rumah,
        no_kk: form.no_kk,
        jenis_kelamin: form.jenis_kelamin,
        agama: form.agama,
        tanggal_lahir: form.tanggal_lahir,
        status_tinggal: form.status_tinggal,
        status_pernikahan: form.status_pernikahan,
        posisi_keluarga: form.posisi_keluarga,
        no_hp: cleanOptional(form.no_hp),
        status_warga: form.status_warga,
        kategori_iuran: form.kategori_iuran || 'Aktif',
        keterangan_iuran: cleanOptional(form.keterangan_iuran)
      };
      if (form.id || form.id_warga) {
        const targetId = form.id || form.id_warga;
        const res = await updateWarga(targetId, payload);
        const updated = res.item;
        if (updated) {
          appState.warga = appState.warga.map((w) =>
            (w.id || w.id_warga) === targetId || w.id_warga === form.id_warga ? updated : w
          );
        }
        showToast(`Data warga "${updated?.nama || form.nama}" berhasil diperbarui.`, 'success');
      } else {
        const res = await createWarga(payload);
        if (res.item) appState.warga.unshift(res.item);
        showToast(`Warga baru "${res.item?.nama || form.nama}" berhasil ditambahkan.`, 'success');
      }
      showModal = false;
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan data warga.', 'danger');
    } finally {
      saving = false;
    }
  }

  async function ubahStatus(w, status) {
    const targetId = w.id || w.id_warga;
    if (busyId) return;
    busyId = targetId;
    try {
      const res = await updateWargaStatus(targetId, status);
      const idx = appState.warga.findIndex((item) => (item.id || item.id_warga) === targetId);
      if (idx !== -1 && res.item) {
        appState.warga[idx] = res.item;
      }
      showToast(`Status ${w.nama} diubah menjadi ${status}.`, 'info');
    } catch (err) {
      showToast(err?.message || 'Gagal mengubah status warga.', 'danger');
    } finally {
      busyId = null;
    }
  }

  function hapusWarga(w) {
    const targetId = w.id || w.id_warga;
    requestConfirm({
      title: 'Hapus Data Warga?',
      message: `Data warga "${w.nama}" (Rumah ${w.no_rumah}) akan dihapus permanen dari daftar.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await deleteWarga(targetId);
          appState.warga = appState.warga.filter((item) => (item.id || item.id_warga) !== targetId);
          showToast(`Data warga "${w.nama}" telah dihapus.`, 'warning');
        } catch (err) {
          showToast(err?.message || 'Gagal menghapus data warga.', 'danger');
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

<!-- Search & Kategori Iuran Filter Toolbar -->
<div class="ap-card mb-4">
  <div class="p-3 d-flex flex-column gap-3">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
      <div class="input-icon-wrap flex-grow-1 ap-search-wide">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input
          type="text"
          class="form-control"
          placeholder="Cari NIK, nama, no. rumah, atau keterangan..."
          bind:value={search}
        />
      </div>
      <span class="small text-ink-muted tabular-nums">
        Menampilkan <b class="text-ink">{filteredWarga.length}</b> dari <b class="text-ink">{wargaInTab.length}</b> warga
      </span>
    </div>

    <div class="d-flex flex-wrap align-items-center gap-2" role="group" aria-label="Filter kategori iuran">
      <span class="small text-ink-muted fw-semibold me-1">Kategori Iuran:</span>
      {#each kategoriFilterTabs as kat (kat)}
        <button
          type="button"
          class="ap-tab-btn py-1 px-2"
          class:active={currentKategori === kat}
          style="font-size: 0.78rem; border: 1px solid var(--border);"
          aria-pressed={currentKategori === kat}
          onclick={() => (currentKategori = kat)}
        >
          <span>{kat === 'Aktif' ? 'Aktif (Wajib Iuran)' : kat}</span>
          <span class="ap-tab-count tabular-nums">{kategoriCounts[kat] ?? 0}</span>
        </button>
      {/each}
    </div>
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
          <th>Kategori Iuran</th>
          <th>JK</th>
          <th>Posisi</th>
          <th>No. HP</th>
          <th class="text-center">Aksi</th>
        </tr>
      </thead>
      <tbody>
        {#each filteredWarga as w (w.id_warga)}
          {@const katIuran = getKategoriIuran(w)}
          {@const ketIuran = cleanOptional(w.keterangan_iuran)}
          <tr>
            <td class="small text-ink-muted tabular-nums">
              {#if cleanOptional(w.nik)}
                {maskNIK(w.nik)}
              {:else}
                <span class="fst-italic opacity-75">Belum ada</span>
              {/if}
            </td>
            <td>
              <div class="d-flex align-items-center gap-2">
                <span class="ap-avatar" style="width: 32px; height: 32px; font-size: 0.78rem;">
                  {w.nama.slice(0, 1).toUpperCase()}
                </span>
                <div class="min-w-0">
                  <div class="fw-semibold text-ink">{w.nama}</div>
                  {#if ketIuran}
                    <small class="text-ink-muted d-block" style="font-size: 0.72rem; line-height: 1.25;">
                      {ketIuran}
                    </small>
                  {/if}
                </div>
              </div>
            </td>
            <td><span class="ap-badge ap-badge-neutral">{w.no_rumah}</span></td>
            <td>
              <span class="ap-badge {getKategoriIuranBadgeClass(katIuran)}">
                {katIuran}
              </span>
            </td>
            <td class="small text-ink-secondary">{w.jenis_kelamin}</td>
            <td>
              <span class="ap-badge {w.posisi_keluarga === 'Kepala Keluarga' ? 'ap-badge-accent' : 'ap-badge-neutral'}">
                {w.posisi_keluarga}
              </span>
            </td>
            <td class="small text-ink-secondary tabular-nums">
              {#if cleanOptional(w.no_hp)}
                {w.no_hp}
              {:else}
                <span class="text-ink-muted fst-italic opacity-75">Belum ada</span>
              {/if}
            </td>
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
                    disabled={busyId === (w.id || w.id_warga)}
                    onclick={() => ubahStatus(w, 'Pindah')}
                  >
                    <i class="fa-solid fa-truck-moving small"></i>
                  </button>
                {:else}
                  <button
                    type="button"
                    class="btn btn-sm btn-soft-accent py-1 px-2"
                    disabled={busyId === (w.id || w.id_warga)}
                    onclick={() => ubahStatus(w, 'Aktif')}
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
            <td colspan="8" class="text-center py-5 text-ink-muted small">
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
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="wNik">NIK (16 Digit — Opsional)</label>
              <input
                id="wNik"
                type="text"
                class="form-control tabular-nums"
                maxlength="16"
                placeholder="Kosongkan jika belum ada NIK"
                bind:value={form.nik}
              />
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="wRumah">No. Rumah / Blok</label>
              <input id="wRumah" type="text" class="form-control" maxlength="30" bind:value={form.no_rumah} required />
            </div>
          </div>
          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="wJk">Jenis Kelamin</label>
              <select id="wJk" class="form-select" bind:value={form.jenis_kelamin}>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="wPosisi">Posisi Keluarga</label>
              <select id="wPosisi" class="form-select" bind:value={form.posisi_keluarga}>
                <option value="Kepala Keluarga">Kepala Keluarga</option>
                <option value="Istri">Istri</option>
                <option value="Anak">Anak</option>
                <option value="Anggota Keluarga">Anggota Keluarga</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
          </div>
          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="wKategoriIuran">Kategori Iuran</label>
              <select id="wKategoriIuran" class="form-select" bind:value={form.kategori_iuran}>
                {#each KATEGORI_IURAN_OPTIONS as opt (opt.value)}
                  <option value={opt.value}>{opt.label}</option>
                {/each}
              </select>
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="wKeteranganIuran">Keterangan Iuran (Opsional)</label>
              <input
                id="wKeteranganIuran"
                type="text"
                class="form-control"
                maxlength="120"
                placeholder="Mis. Ketua RT. 09 / Rumah Kosong"
                bind:value={form.keterangan_iuran}
              />
            </div>
          </div>
          <div class="mb-1">
            <label class="form-label small fw-semibold" for="wHp">No. HP / WhatsApp (Opsional)</label>
            <input
              id="wHp"
              type="text"
              class="form-control tabular-nums"
              maxlength="20"
              placeholder="Kosongkan jika belum ada No. HP"
              bind:value={form.no_hp}
            />
          </div>
        </div>
        <div class="ap-modal-footer">
          <button type="button" class="btn btn-surface" disabled={saving} onclick={() => (showModal = false)}>
            Tutup
          </button>
          <button type="submit" class="btn btn-primary px-4" disabled={saving}>
            {#if saving}
              <i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...
            {:else}
              Simpan Data
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}
