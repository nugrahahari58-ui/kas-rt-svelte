<script>
  import { appState, saveState, formatRupiah, MONTHS } from '../store.svelte.js';

  let tahun = $state('2026');
  let search = $state('');

  let kepalaKeluarga = $derived(
    appState.warga.filter(
      (w) =>
        w.status_warga === 'Aktif' &&
        w.posisi_keluarga === 'Kepala Keluarga' &&
        (w.nama.toLowerCase().includes(search.toLowerCase()) || w.no_rumah.toLowerCase().includes(search.toLowerCase()))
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
    }
    saveState();
  }

  function countPaid(id_warga) {
    return MONTHS.filter((m) => isPaid(id_warga, m.full)).length;
  }
</script>

<div class="card border-0 shadow-sm rounded-3 mb-4">
  <div class="card-body d-flex flex-wrap justify-content-between align-items-center gap-3">
    <div class="d-flex align-items-center gap-2">
      <label class="fw-semibold small mb-0">Tahun:</label>
      <select class="form-select form-select-sm" style="width: 100px;" bind:value={tahun}>
        <option value="2025">2025</option>
        <option value="2026">2026</option>
        <option value="2027">2027</option>
      </select>
      <input type="text" class="form-control form-control-sm" style="width: 220px;" placeholder="Cari warga / rumah..." bind:value={search} />
    </div>
    <small class="text-muted">
      * Centang untuk menandai <b>LUNAS ({formatRupiah(appState.settings.nominal_iuran)})</b>. Otomatis tersinkron ke Arus Kas.
    </small>
  </div>
</div>

<div class="table-responsive bg-white rounded-3 shadow-sm">
  <table class="table align-middle table-hover mb-0">
    <thead class="table-light text-center">
      <tr>
        <th class="text-start" style="min-width: 170px;">Nama Warga (Rumah)</th>
        <th>Lunas</th>
        <th>Sisa</th>
        {#each MONTHS as m}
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
            <div class="fw-bold">{w.nama}</div>
            <small class="text-muted">{w.no_rumah}</small>
          </td>
          <td class="text-center">
            <div class="small text-muted">{paid} Bln</div>
            <div class="fw-bold text-success small">{formatRupiah(paid * appState.settings.nominal_iuran)}</div>
          </td>
          <td class="text-center">
            <div class="small text-muted">{sisa} Bln</div>
            <div class="fw-bold text-danger small">{formatRupiah(sisa * appState.settings.nominal_iuran)}</div>
          </td>
          {#each MONTHS as m}
            <td class="text-center">
              <input
                type="checkbox"
                class="ceklist-checkbox"
                checked={isPaid(w.id_warga, m.full)}
                onchange={() => toggleBayar(w, m.full)}
              />
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
