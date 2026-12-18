<script>
  import { appState, saveState, formatRupiah, MONTHS } from '../store.svelte.js';

  let search = $state('');
  let filterJenis = $state('');
  let modalType = $state(null); // 'masuk' | 'keluar' | null

  let formMasuk = $state({ id_warga: 'EXTERNAL', nama_pembayar: '', bulan: 'Januari', tahun: '2026', kategori: 'Iuran Bulanan', jumlah: 50000, tanggal_bayar: new Date().toISOString().slice(0, 10) });
  let formKeluar = $state({ keperluan: '', kategori: 'Operasional', jumlah: 0, tanggal_keluar: new Date().toISOString().slice(0, 10) });

  let combinedList = $derived.by(() => {
    const masuk = appState.iuran.map((i) => ({
      id: i.id_iuran,
      jenis: 'Pemasukan',
      keterangan: `${i.nama_pembayar || i.id_warga} (${i.bulan} ${i.tahun})`,
      kategori: i.kategori || 'Iuran Bulanan',
      jumlah: Number(i.jumlah || 0),
      tanggal: i.tanggal_bayar
    }));
    const keluar = appState.kasKeluar.map((k) => ({
      id: k.id_keluar,
      jenis: 'Pengeluaran',
      keterangan: k.keperluan,
      kategori: k.kategori || 'Lain-lain',
      jumlah: Number(k.jumlah || 0),
      tanggal: k.tanggal_keluar
    }));
    return [...masuk, ...keluar]
      .filter((tx) => {
        const matchJenis = !filterJenis || tx.jenis === filterJenis;
        const matchSearch = tx.keterangan.toLowerCase().includes(search.toLowerCase()) || tx.kategori.toLowerCase().includes(search.toLowerCase());
        return matchJenis && matchSearch;
      })
      .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  });

  function simpanMasuk(e) {
    e.preventDefault();
    const w = appState.warga.find((x) => x.id_warga === formMasuk.id_warga);
    appState.iuran.unshift({
      id_iuran: 'TX-I-' + String(appState.iuran.length + 1).padStart(3, '0'),
      ...formMasuk,
      nama_pembayar: w ? w.nama : formMasuk.nama_pembayar || 'Pihak Luar',
      petugas: appState.user.username
    });
    saveState();
    modalType = null;
  }

  function simpanKeluar(e) {
    e.preventDefault();
    appState.kasKeluar.unshift({
      id_keluar: 'TX-K-' + String(appState.kasKeluar.length + 1).padStart(3, '0'),
      ...formKeluar,
      petugas: appState.user.username
    });
    saveState();
    modalType = null;
  }

  function hapusTx(tx) {
    if (!confirm('Hapus transaksi ini?')) return;
    if (tx.jenis === 'Pemasukan') {
      appState.iuran = appState.iuran.filter((i) => i.id_iuran !== tx.id);
    } else {
      appState.kasKeluar = appState.kasKeluar.filter((k) => k.id_keluar !== tx.id);
    }
    saveState();
  }
</script>

<div class="card border-0 shadow-sm rounded-3 mb-4">
  <div class="card-body d-flex flex-wrap gap-2 align-items-center justify-content-between">
    <div class="d-flex flex-wrap gap-2">
      <input type="text" class="form-control" style="max-width: 240px;" placeholder="Cari transaksi..." bind:value={search} />
      <select class="form-select" style="max-width: 180px;" bind:value={filterJenis}>
        <option value="">Semua Aliran</option>
        <option value="Pemasukan">Pemasukan</option>
        <option value="Pengeluaran">Pengeluaran</option>
      </select>
    </div>
    <div class="d-flex gap-2">
      <button class="btn btn-success" onclick={() => (modalType = 'masuk')}>
        <i class="fa-solid fa-wallet me-1"></i> Catat Pemasukan
      </button>
      <button class="btn btn-danger" onclick={() => (modalType = 'keluar')}>
        <i class="fa-solid fa-arrow-up-from-bracket me-1"></i> Catat Pengeluaran
      </button>
    </div>
  </div>
</div>

<div class="table-responsive bg-white rounded-3 shadow-sm">
  <table class="table align-middle table-hover mb-0">
    <thead class="table-light">
      <tr>
        <th>Tanggal</th>
        <th>Aliran</th>
        <th>Keterangan</th>
        <th>Kategori</th>
        <th class="text-end">Nominal</th>
        <th class="text-center">Aksi</th>
      </tr>
    </thead>
    <tbody>
      {#each combinedList as tx (tx.id)}
        <tr>
          <td class="small text-muted">{tx.tanggal}</td>
          <td>
            <span class="badge {tx.jenis === 'Pemasukan' ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}">
              {tx.jenis}
            </span>
          </td>
          <td class="fw-medium">{tx.keterangan}</td>
          <td><span class="badge bg-light text-dark border">{tx.kategori}</span></td>
          <td class="text-end fw-bold {tx.jenis === 'Pemasukan' ? 'text-success' : 'text-danger'}">
            {tx.jenis === 'Pemasukan' ? '+' : '-'}{formatRupiah(tx.jumlah)}
          </td>
          <td class="text-center">
            <button class="btn btn-sm btn-light border text-danger" onclick={() => hapusTx(tx)}>
              <i class="fa-solid fa-trash"></i>
            </button>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

{#if modalType === 'masuk'}
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content border-0 shadow">
        <div class="modal-header">
          <h5 class="modal-title fw-bold">Catat Pemasukan Kas</h5>
          <button type="button" class="btn-close" onclick={() => (modalType = null)}></button>
        </div>
        <form onsubmit={simpanMasuk}>
          <div class="modal-body">
            <div class="mb-2">
              <label class="form-label small fw-semibold">Warga Pembayar</label>
              <select class="form-select" bind:value={formMasuk.id_warga}>
                <option value="EXTERNAL">-- Pihak Luar / Non-Warga --</option>
                {#each appState.warga.filter((w) => w.status_warga === 'Aktif') as w}
                  <option value={w.id_warga}>{w.nama} ({w.no_rumah})</option>
                {/each}
              </select>
            </div>
            {#if formMasuk.id_warga === 'EXTERNAL'}
              <div class="mb-2">
                <label class="form-label small fw-semibold">Nama Sumber Dana</label>
                <input type="text" class="form-control" bind:value={formMasuk.nama_pembayar} required />
              </div>
            {/if}
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small fw-semibold">Bulan</label>
                <select class="form-select" bind:value={formMasuk.bulan}>
                  {#each MONTHS as m}<option value={m.full}>{m.full}</option>{/each}
                </select>
              </div>
              <div class="col-6">
                <label class="form-label small fw-semibold">Kategori</label>
                <select class="form-select" bind:value={formMasuk.kategori}>
                  {#each appState.settings.kategori_pemasukan as k}<option value={k}>{k}</option>{/each}
                </select>
              </div>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small fw-semibold">Jumlah (Rp)</label>
                <input type="number" class="form-control" bind:value={formMasuk.jumlah} required />
              </div>
              <div class="col-6">
                <label class="form-label small fw-semibold">Tanggal</label>
                <input type="date" class="form-control" bind:value={formMasuk.tanggal_bayar} required />
              </div>
            </div>
          </div>
          <div class="modal-footer bg-light">
            <button type="button" class="btn btn-secondary" onclick={() => (modalType = null)}>Batal</button>
            <button type="submit" class="btn btn-success">Simpan</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

{#if modalType === 'keluar'}
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content border-0 shadow">
        <div class="modal-header">
          <h5 class="modal-title fw-bold">Catat Pengeluaran Kas</h5>
          <button type="button" class="btn-close" onclick={() => (modalType = null)}></button>
        </div>
        <form onsubmit={simpanKeluar}>
          <div class="modal-body">
            <div class="mb-2">
              <label class="form-label small fw-semibold">Keperluan</label>
              <textarea class="form-control" rows="2" bind:value={formKeluar.keperluan} required></textarea>
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">Kategori</label>
              <select class="form-select" bind:value={formKeluar.kategori}>
                {#each appState.settings.kategori_pengeluaran as k}<option value={k}>{k}</option>{/each}
              </select>
            </div>
            <div class="row g-2">
              <div class="col-6">
                <label class="form-label small fw-semibold">Jumlah (Rp)</label>
                <input type="number" class="form-control" bind:value={formKeluar.jumlah} required />
              </div>
              <div class="col-6">
                <label class="form-label small fw-semibold">Tanggal</label>
                <input type="date" class="form-control" bind:value={formKeluar.tanggal_keluar} required />
              </div>
            </div>
          </div>
          <div class="modal-footer bg-light">
            <button type="button" class="btn btn-secondary" onclick={() => (modalType = null)}>Batal</button>
            <button type="submit" class="btn btn-danger">Simpan</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}
