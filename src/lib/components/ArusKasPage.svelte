<script>
  import { createIuran, createKasKeluar, deleteIuran, deleteKasKeluar } from '../api.js';
  import {
    appState,
    formatPrivateRupiah,
    formatRupiah,
    MONTHS,
    normalizeVisibilitasKeuangan,
    showToast,
    requestConfirm
  } from '../store.svelte.js';

  let search = $state('');
  let filterJenis = $state('');
  let modalType = $state(null); // 'masuk' | 'keluar' | null
  let saving = $state(false);

  let formMasuk = $state({
    id_warga: 'EXTERNAL',
    nama_pembayar: '',
    bulan: 'Januari',
    tahun: '2026',
    kategori: 'Iuran Bulanan',
    jumlah: 0,
    tanggal_bayar: new Date().toISOString().slice(0, 10)
  });

  let formKeluar = $state({
    keperluan: '',
    kategori: 'Operasional',
    jumlah: 0,
    tanggal_keluar: new Date().toISOString().slice(0, 10)
  });

  let vis = $derived(normalizeVisibilitasKeuangan(appState.settings.visibilitas_keuangan));
  let totalMasukRaw = $derived(appState.ringkasanKas?.total_pemasukan);
  let totalKeluarRaw = $derived(appState.ringkasanKas?.total_pengeluaran);
  let saldoBersihRaw = $derived(appState.ringkasanKas?.saldo_berjalan);

  let combinedList = $derived.by(() => {
    const masuk = appState.iuran.map((i) => ({
      id: i.id_iuran,
      rawId: i.id || i.id_iuran,
      jenis: 'Pemasukan',
      keterangan: `${i.nama_pembayar || i.id_warga} (${i.bulan} ${i.tahun})`,
      kategori: i.kategori || 'Iuran Bulanan',
      jumlah: Number(i.jumlah || 0),
      tanggal: i.tanggal_bayar
    }));
    const keluar = appState.kasKeluar.map((k) => ({
      id: k.id_keluar,
      rawId: k.id || k.id_keluar,
      jenis: 'Pengeluaran',
      keterangan: k.keperluan,
      kategori: k.kategori || 'Lain-lain',
      jumlah: Number(k.jumlah || 0),
      tanggal: k.tanggal_keluar
    }));
    return [...masuk, ...keluar]
      .filter((tx) => {
        const matchJenis = !filterJenis || tx.jenis === filterJenis;
        const q = search.toLowerCase();
        const matchSearch =
          String(tx.keterangan || '').toLowerCase().includes(q) ||
          String(tx.kategori || '').toLowerCase().includes(q);
        return matchJenis && matchSearch;
      })
      .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  });

  function openMasuk() {
    formMasuk = {
      id_warga: 'EXTERNAL',
      nama_pembayar: '',
      bulan: 'Januari',
      tahun: String(new Date().getFullYear()),
      kategori: appState.settings.kategori_pemasukan[0] || 'Iuran Bulanan',
      jumlah: Number(appState.settings.nominal_iuran || 50000),
      tanggal_bayar: new Date().toISOString().slice(0, 10)
    };
    modalType = 'masuk';
  }

  function openKeluar() {
    formKeluar = {
      keperluan: '',
      kategori: appState.settings.kategori_pengeluaran[0] || 'Operasional',
      jumlah: 0,
      tanggal_keluar: new Date().toISOString().slice(0, 10)
    };
    modalType = 'keluar';
  }

  async function simpanMasuk(e) {
    e.preventDefault();
    if (saving) return;
    saving = true;
    try {
      const w = appState.warga.find((x) => x.id_warga === formMasuk.id_warga);
      const payload = {
        ...formMasuk,
        jumlah: Number(formMasuk.jumlah || 0),
        nama_pembayar: w ? w.nama : formMasuk.nama_pembayar || 'Pihak Luar'
      };
      const res = await createIuran(payload);
      if (res.item) appState.iuran.unshift(res.item);
      if (res.ringkasanKas) appState.ringkasanKas = res.ringkasanKas;
      modalType = null;
      showToast(`Pemasukan ${formatRupiah(payload.jumlah)} berhasil dicatat.`, 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal mencatat pemasukan kas.', 'danger');
    } finally {
      saving = false;
    }
  }

  async function simpanKeluar(e) {
    e.preventDefault();
    if (saving) return;
    saving = true;
    try {
      const payload = {
        ...formKeluar,
        jumlah: Number(formKeluar.jumlah || 0)
      };
      const res = await createKasKeluar(payload);
      if (res.item) appState.kasKeluar.unshift(res.item);
      if (res.ringkasanKas) appState.ringkasanKas = res.ringkasanKas;
      modalType = null;
      showToast(`Pengeluaran ${formatRupiah(payload.jumlah)} berhasil dicatat.`, 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal mencatat pengeluaran kas.', 'danger');
    } finally {
      saving = false;
    }
  }

  function hapusTx(tx) {
    requestConfirm({
      title: 'Hapus Transaksi Kas?',
      message: `Transaksi ${tx.jenis} "${tx.keterangan}" sebesar ${formatRupiah(tx.jumlah)} akan dihapus dari buku kas.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
      onConfirm: async () => {
        try {
          if (tx.jenis === 'Pemasukan') {
            const res = await deleteIuran(tx.rawId);
            appState.iuran = appState.iuran.filter((i) => (i.id || i.id_iuran) !== tx.rawId && i.id_iuran !== tx.id);
            if (res?.ringkasanKas) appState.ringkasanKas = res.ringkasanKas;
          } else {
            const res = await deleteKasKeluar(tx.rawId);
            appState.kasKeluar = appState.kasKeluar.filter((k) => (k.id || k.id_keluar) !== tx.rawId && k.id_keluar !== tx.id);
            if (res?.ringkasanKas) appState.ringkasanKas = res.ringkasanKas;
          }
          showToast('Transaksi berhasil dihapus.', 'warning');
        } catch (err) {
          showToast(err?.message || 'Gagal menghapus transaksi kas.', 'danger');
        }
      }
    });
  }

  $effect(() => {
    function onKey(e) {
      if (e.key === 'Escape' && modalType) modalType = null;
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
</script>

<!-- Summary Strip -->
<div class="row g-3 mb-4">
  <div class="col-12 col-md-4">
    <div class="ap-card p-3 d-flex align-items-center justify-content-between">
      <div>
        <small class="text-ink-muted d-block">Total Pemasukan</small>
        <div class="fw-bold font-display fs-5 text-success tabular-nums">{formatPrivateRupiah(totalMasukRaw, vis.pemasukan_iuran)}</div>
      </div>
      <span class="ap-kpi-icon emerald"><i class="fa-solid fa-arrow-down"></i></span>
    </div>
  </div>
  <div class="col-12 col-md-4">
    <div class="ap-card p-3 d-flex align-items-center justify-content-between">
      <div>
        <small class="text-ink-muted d-block">Total Pengeluaran</small>
        <div class="fw-bold font-display fs-5 text-danger tabular-nums">{formatPrivateRupiah(totalKeluarRaw, vis.kas_keluar)}</div>
      </div>
      <span class="ap-kpi-icon rose"><i class="fa-solid fa-arrow-up-right-from-square"></i></span>
    </div>
  </div>
  <div class="col-12 col-md-4">
    <div class="ap-card p-3 d-flex align-items-center justify-content-between">
      <div>
        <small class="text-ink-muted d-block">Saldo Kas Bersih</small>
        <div class="fw-bold font-display fs-5 text-accent tabular-nums">{formatPrivateRupiah(saldoBersihRaw, vis.sisa_saldo_kas)}</div>
      </div>
      <span class="ap-kpi-icon accent"><i class="fa-solid fa-scale-balanced"></i></span>
    </div>
  </div>
</div>

<!-- Filter & Action Toolbar -->
<div class="ap-card mb-4">
  <div class="p-3 d-flex flex-wrap gap-2 align-items-center justify-content-between">
    <div class="d-flex flex-wrap gap-2 flex-grow-1">
      <div class="input-icon-wrap ap-search-input">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input type="text" class="form-control" placeholder="Cari transaksi atau kategori..." bind:value={search} />
      </div>
      <select class="form-select ap-filter-select" bind:value={filterJenis}>
        <option value="">Semua Aliran</option>
        <option value="Pemasukan">Pemasukan</option>
        <option value="Pengeluaran">Pengeluaran</option>
      </select>
    </div>
    <div class="d-flex flex-wrap gap-2 ap-toolbar-actions">
      <button type="button" class="btn btn-success fw-semibold px-3" onclick={openMasuk}>
        <i class="fa-solid fa-wallet me-1"></i> Catat Pemasukan
      </button>
      <button type="button" class="btn btn-danger fw-semibold px-3" onclick={openKeluar}>
        <i class="fa-solid fa-arrow-up-from-bracket me-1"></i> Catat Pengeluaran
      </button>
    </div>
  </div>
</div>

<!-- Unified Ledger Table -->
<div class="ap-table-wrap">
  <div class="table-responsive">
    <table class="table ap-table table-hover">
      <thead>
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
            <td class="small text-ink-muted tabular-nums text-nowrap">{tx.tanggal}</td>
            <td>
              <span class="ap-badge {tx.jenis === 'Pemasukan' ? 'ap-badge-success' : 'ap-badge-danger'}">
                <i class="fa-solid {tx.jenis === 'Pemasukan' ? 'fa-arrow-down' : 'fa-arrow-up'}"></i>
                {tx.jenis}
              </span>
            </td>
            <td class="fw-medium text-ink">{tx.keterangan}</td>
            <td><span class="ap-badge ap-badge-neutral">{tx.kategori}</span></td>
            <td class="text-end fw-bold tabular-nums text-nowrap {tx.jenis === 'Pemasukan' ? 'text-success' : 'text-danger'}">
              {tx.jenis === 'Pemasukan' ? '+' : '-'}{formatRupiah(tx.jumlah)}
            </td>
            <td class="text-center">
              <button
                type="button"
                class="btn-icon-sm danger"
                aria-label="Hapus transaksi {tx.keterangan}"
                title="Hapus"
                onclick={() => hapusTx(tx)}
              >
                <i class="fa-solid fa-trash small"></i>
              </button>
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan="6" class="text-center py-5 text-ink-muted small">
              Tidak ada transaksi kas yang cocok dengan filter.
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<!-- Modal Catat Pemasukan -->
{#if modalType === 'masuk'}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) modalType = null;
    }}
  >
    <div class="ap-modal-card" role="dialog" aria-modal="true" aria-label="Catat Pemasukan Kas">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon emerald" style="width: 36px; height: 36px;">
            <i class="fa-solid fa-wallet"></i>
          </span>
          <h5 class="fw-bold font-display mb-0">Catat Pemasukan Kas</h5>
        </div>
        <button type="button" class="btn-icon-sm" aria-label="Tutup" onclick={() => (modalType = null)}>
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <form onsubmit={simpanMasuk}>
        <div class="ap-modal-body">
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="mWarga">Warga Pembayar</label>
            <select id="mWarga" class="form-select" bind:value={formMasuk.id_warga}>
              <option value="EXTERNAL">-- Pihak Luar / Non-Warga --</option>
              {#each appState.warga.filter((w) => (w.status_warga || 'Aktif') === 'Aktif') as w (w.id_warga)}
                <option value={w.id_warga}>{w.nama} ({w.no_rumah})</option>
              {/each}
            </select>
          </div>
          {#if formMasuk.id_warga === 'EXTERNAL'}
            <div class="mb-3">
              <label class="form-label small fw-semibold" for="mSumber">Nama Sumber Dana</label>
              <input id="mSumber" type="text" class="form-control" bind:value={formMasuk.nama_pembayar} required />
            </div>
          {/if}
          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="mBulan">Bulan</label>
              <select id="mBulan" class="form-select" bind:value={formMasuk.bulan}>
                {#each MONTHS as m}<option value={m.full}>{m.full}</option>{/each}
              </select>
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="mKat">Kategori</label>
              <select id="mKat" class="form-select" bind:value={formMasuk.kategori}>
                {#each appState.settings.kategori_pemasukan as k}<option value={k}>{k}</option>{/each}
              </select>
            </div>
          </div>
          <div class="row g-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="mJumlah">Jumlah (Rp)</label>
              <input id="mJumlah" type="number" class="form-control tabular-nums" min="1" bind:value={formMasuk.jumlah} required />
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="mTgl">Tanggal</label>
              <input id="mTgl" type="date" class="form-control" bind:value={formMasuk.tanggal_bayar} required />
            </div>
          </div>
        </div>
        <div class="ap-modal-footer">
          <button type="button" class="btn btn-surface" disabled={saving} onclick={() => (modalType = null)}>Batal</button>
          <button type="submit" class="btn btn-success fw-semibold px-4" disabled={saving}>
            {#if saving}
              <i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...
            {:else}
              Simpan Pemasukan
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- Modal Catat Pengeluaran -->
{#if modalType === 'keluar'}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) modalType = null;
    }}
  >
    <div class="ap-modal-card" role="dialog" aria-modal="true" aria-label="Catat Pengeluaran Kas">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon rose" style="width: 36px; height: 36px;">
            <i class="fa-solid fa-arrow-up-from-bracket"></i>
          </span>
          <h5 class="fw-bold font-display mb-0">Catat Pengeluaran Kas</h5>
        </div>
        <button type="button" class="btn-icon-sm" aria-label="Tutup" onclick={() => (modalType = null)}>
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <form onsubmit={simpanKeluar}>
        <div class="ap-modal-body">
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="kPerlu">Keperluan</label>
            <textarea id="kPerlu" class="form-control" rows="2" bind:value={formKeluar.keperluan} required></textarea>
          </div>
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="kKat">Kategori</label>
            <select id="kKat" class="form-select" bind:value={formKeluar.kategori}>
              {#each appState.settings.kategori_pengeluaran as k}<option value={k}>{k}</option>{/each}
            </select>
          </div>
          <div class="row g-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="kJumlah">Jumlah (Rp)</label>
              <input id="kJumlah" type="number" class="form-control tabular-nums" min="1" bind:value={formKeluar.jumlah} required />
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="kTgl">Tanggal</label>
              <input id="kTgl" type="date" class="form-control" bind:value={formKeluar.tanggal_keluar} required />
            </div>
          </div>
        </div>
        <div class="ap-modal-footer">
          <button type="button" class="btn btn-surface" disabled={saving} onclick={() => (modalType = null)}>Batal</button>
          <button type="submit" class="btn btn-danger fw-semibold px-4" disabled={saving}>
            {#if saving}
              <i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...
            {:else}
              Simpan Pengeluaran
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}
