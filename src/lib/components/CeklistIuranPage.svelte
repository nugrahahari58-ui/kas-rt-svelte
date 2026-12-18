<script>
  import { appState, saveState, formatRupiah, MONTHS, showToast } from '../store.svelte.js';

  let tahun = $state('2026');
  let search = $state('');

  const years = ['2025', '2026', '2027'];

  let kepalaKeluarga = $derived(
    appState.warga.filter(
      (w) =>
        (w.status_warga || 'Aktif') === 'Aktif' &&
        w.posisi_keluarga === 'Kepala Keluarga' &&
        (w.nama.toLowerCase().includes(search.toLowerCase()) ||
          String(w.no_rumah || '').toLowerCase().includes(search.toLowerCase()))
    )
  );

  function isPaid(id_warga, fullMonth) {
    return appState.iuran.some(
      (tx) => tx.id_warga === id_warga && String(tx.tahun) === String(tahun) && tx.bulan === fullMonth
    );
  }

  function toggleBayar(warga, fullMonth) {
    const idx = appState.iuran.findIndex(
      (tx) => tx.id_warga === warga.id_warga && String(tx.tahun) === String(tahun) && tx.bulan === fullMonth
    );
    if (idx !== -1) {
      appState.iuran.splice(idx, 1);
      showToast(`Iuran ${warga.nama} (${fullMonth} ${tahun}) dibatalkan.`, 'info', 2200);
    } else {
      appState.iuran.unshift({
        id_iuran: 'TX-I-' + Date.now().toString().slice(-4),
        id_warga: warga.id_warga,
        nama_pembayar: warga.nama,
        bulan: fullMonth,
        tahun: tahun,
        kategori: 'Iuran Bulanan',
        jumlah: Number(appState.settings.nominal_iuran || 50000),
        tanggal_bayar: new Date().toISOString().slice(0, 10),
        petugas: appState.user.username
      });
      showToast(`Iuran ${warga.nama} (${fullMonth} ${tahun}) ditandai LUNAS.`, 'success', 2200);
    }
    saveState();
  }

  function countPaid(id_warga) {
    return MONTHS.filter((m) => isPaid(id_warga, m.full)).length;
  }
</script>

<!-- Year Pill Selector & Search -->
<div class="ap-card mb-4">
  <div class="p-3 d-flex flex-wrap justify-content-between align-items-center gap-3">
    <div class="d-flex flex-wrap align-items-center gap-3">
      <div class="ap-tabs">
        {#each years as y (y)}
          <button type="button" class="ap-tab-btn tabular-nums" class:active={tahun === y} onclick={() => (tahun = y)}>
            {y}
          </button>
        {/each}
      </div>

      <div class="input-icon-wrap" style="min-width: 220px;">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input type="text" class="form-control" placeholder="Cari kepala keluarga / rumah..." bind:value={search} />
      </div>
    </div>

    <div class="ap-well px-3 py-2 small text-ink-secondary">
      <i class="fa-solid fa-circle-info text-accent me-1"></i>
      Tarif default: <b class="text-ink tabular-nums">{formatRupiah(appState.settings.nominal_iuran)}</b>/bln • Sinkron otomatis ke Arus Kas
    </div>
  </div>
</div>

<!-- 12-Month Matrix -->
<div class="ap-table-wrap">
  <div class="table-responsive">
    <table class="table ap-table table-hover">
      <thead class="text-center">
        <tr>
          <th class="text-start" style="min-width: 190px;">Kepala Keluarga</th>
          <th>Lunas</th>
          <th>Sisa</th>
          {#each MONTHS as m (m.key)}
            <th>{m.label}</th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each kepalaKeluarga as w (w.id_warga)}
          {@const paid = countPaid(w.id_warga)}
          {@const sisa = 12 - paid}
          <tr>
            <td>
              <div class="fw-semibold text-ink">{w.nama}</div>
              <small class="text-ink-muted">{w.no_rumah}</small>
            </td>
            <td class="text-center tabular-nums">
              <div class="small text-ink-muted">{paid} Bln</div>
              <div class="fw-bold text-success small">{formatRupiah(paid * appState.settings.nominal_iuran)}</div>
            </td>
            <td class="text-center tabular-nums">
              <div class="small text-ink-muted">{sisa} Bln</div>
              <div class="fw-bold text-danger small">{formatRupiah(sisa * appState.settings.nominal_iuran)}</div>
            </td>
            {#each MONTHS as m (m.key)}
              <td class="text-center">
                <input
                  type="checkbox"
                  class="ceklist-checkbox"
                  aria-label="Iuran {w.nama} bulan {m.full} {tahun}"
                  checked={isPaid(w.id_warga, m.full)}
                  onchange={() => toggleBayar(w, m.full)}
                />
              </td>
            {/each}
          </tr>
        {:else}
          <tr>
            <td colspan="15" class="text-center py-5 text-ink-muted small">
              Tidak ada data Kepala Keluarga aktif yang sesuai.
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>
