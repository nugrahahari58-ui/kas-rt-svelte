<script>
  import { appState, formatRupiah } from '../store.svelte.js';

  let totalPemasukan = $derived(appState.iuran.reduce((acc, i) => acc + Number(i.jumlah || 0), 0));
  let totalPengeluaran = $derived(appState.kasKeluar.reduce((acc, k) => acc + Number(k.jumlah || 0), 0));
  let sisaSaldo = $derived(totalPemasukan - totalPengeluaran);
  let totalWarga = $derived(appState.warga.filter((w) => w.status_warga === 'Aktif').length);
  let aduanPending = $derived(appState.pengaduanSaran.filter((a) => a.status !== 'Selesai'));
</script>

<div class="row g-3 mb-4">
  <div class="col-12 col-md-6 col-lg-3">
    <div class="card stat-card shadow-sm bg-white">
      <div class="card-body p-4 d-flex align-items-center justify-content-between">
        <div>
          <span class="text-muted small fw-medium">Pemasukan Iuran</span>
          <h4 class="fw-bold text-success mt-1 mb-0">{formatRupiah(totalPemasukan)}</h4>
        </div>
        <div class="p-3 bg-success-subtle text-success rounded-3"><i class="fa-solid fa-wallet fa-xl"></i></div>
      </div>
    </div>
  </div>

  <div class="col-12 col-md-6 col-lg-3">
    <div class="card stat-card shadow-sm bg-white">
      <div class="card-body p-4 d-flex align-items-center justify-content-between">
        <div>
          <span class="text-muted small fw-medium">Kas Keluar</span>
          <h4 class="fw-bold text-danger mt-1 mb-0">{formatRupiah(totalPengeluaran)}</h4>
        </div>
        <div class="p-3 bg-danger-subtle text-danger rounded-3"><i class="fa-solid fa-arrow-up-from-bracket fa-xl"></i></div>
      </div>
    </div>
  </div>

  <div class="col-12 col-md-6 col-lg-3">
    <div class="card stat-card shadow-sm bg-white">
      <div class="card-body p-4 d-flex align-items-center justify-content-between">
        <div>
          <span class="text-muted small fw-medium">Sisa Saldo Kas</span>
          <h4 class="fw-bold text-primary mt-1 mb-0">{formatRupiah(sisaSaldo)}</h4>
        </div>
        <div class="p-3 bg-primary-subtle text-primary rounded-3"><i class="fa-solid fa-scale-balanced fa-xl"></i></div>
      </div>
    </div>
  </div>

  <div class="col-12 col-md-6 col-lg-3">
    <div class="card stat-card shadow-sm bg-white">
      <div class="card-body p-4 d-flex align-items-center justify-content-between">
        <div>
          <span class="text-muted small fw-medium">Warga Aktif</span>
          <h4 class="fw-bold text-dark mt-1 mb-0">{totalWarga} Jiwa</h4>
        </div>
        <div class="p-3 bg-info-subtle text-info rounded-3"><i class="fa-solid fa-address-book fa-xl"></i></div>
      </div>
    </div>
  </div>
</div>

<div class="row g-4">
  <div class="col-12 col-xl-7">
    <div class="card border-0 shadow-sm rounded-3 h-100">
      <div class="card-header bg-white border-0 pt-4 px-4 d-flex justify-content-between align-items-center">
        <h6 class="fw-bold mb-0">Profil Warga Terkini</h6>
        <button class="btn btn-sm btn-outline-primary" onclick={() => (appState.activePage = 'warga')}>Detail Warga</button>
      </div>
      <div class="card-body px-4 pb-4">
        <div class="table-responsive">
          <table class="table align-middle mb-0">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Rumah</th>
                <th>Posisi</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {#each appState.warga.slice(0, 5) as w}
                <tr>
                  <td class="fw-medium">{w.nama}</td>
                  <td>{w.no_rumah}</td>
                  <td class="small text-muted">{w.posisi_keluarga}</td>
                  <td>
                    <span class="badge {w.status_warga === 'Aktif' ? 'bg-success-subtle text-success' : 'bg-warning-subtle text-warning'}">
                      {w.status_warga}
                    </span>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>

  <div class="col-12 col-xl-5">
    <div class="card border-0 shadow-sm rounded-3 h-100">
      <div class="card-header bg-white border-0 pt-4 px-4 d-flex justify-content-between align-items-center">
        <h6 class="fw-bold mb-0">Aduan Pending ({aduanPending.length})</h6>
        <button class="btn btn-sm btn-outline-primary" onclick={() => (appState.activePage = 'layanan-warga')}>Kelola</button>
      </div>
      <div class="card-body px-4 pb-4">
        {#if aduanPending.length === 0}
          <div class="text-center py-4 text-muted small">Semua aduan telah diselesaikan.</div>
        {:else}
          {#each aduanPending as ad}
            <div class="p-3 border rounded-3 mb-2 bg-light">
              <div class="d-flex justify-content-between mb-1">
                <strong class="small">{ad.nama_pengadu}</strong>
                <span class="badge bg-danger">{ad.status}</span>
              </div>
              <p class="small text-muted mb-0">{ad.detail_pengaduan}</p>
            </div>
          {/each}
        {/if}
      </div>
    </div>
  </div>
</div>
