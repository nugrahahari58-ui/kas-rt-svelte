<script>
  import {
    ceklistBayarIuran,
    ceklistBayarIuranBulk,
    unceklistIuran,
    unceklistIuranBulk
  } from '../api.js';
  import {
    appState,
    formatRupiah,
    getKategoriIuran,
    getKategoriIuranBadgeClass,
    isWajibIuran,
    MONTHS,
    requestConfirm,
    showToast
  } from '../store.svelte.js';

  let tahun = $state('2026');
  let search = $state('');
  let modeTanpaKas = $state(false);
  let showNonWajib = $state(false);
  let busyCells = $state({});
  let busyMonths = $state({});

  const years = ['2025', '2026', '2027'];

  let semuaKepalaKeluargaAktif = $derived(
    appState.warga.filter(
      (w) => (w.status_warga || 'Aktif') === 'Aktif' && w.posisi_keluarga === 'Kepala Keluarga'
    )
  );

  let wajibIuranList = $derived(semuaKepalaKeluargaAktif.filter((w) => isWajibIuran(w)));
  let bebasIuranList = $derived(semuaKepalaKeluargaAktif.filter((w) => !isWajibIuran(w)));
  let showPengurusBySetting = $derived(
    Boolean(appState.settings?.setting_ui?.tampilkan_pengurus_ceklist)
  );
  let hiddenNonWajibCount = $derived(
    bebasIuranList.filter((w) => !(showPengurusBySetting && getKategoriIuran(w) === 'Pengurus')).length
  );

  let kepalaKeluarga = $derived.by(() => {
    let source;
    if (showNonWajib) {
      source = semuaKepalaKeluargaAktif;
    } else if (showPengurusBySetting) {
      source = semuaKepalaKeluargaAktif.filter(
        (w) => isWajibIuran(w) || getKategoriIuran(w) === 'Pengurus'
      );
    } else {
      source = wajibIuranList;
    }
    const q = search.trim().toLowerCase();
    if (!q) return source;
    return source.filter(
      (w) =>
        String(w.nama || '').toLowerCase().includes(q) ||
        String(w.no_rumah || '').toLowerCase().includes(q) ||
        String(w.keterangan_iuran || '').toLowerCase().includes(q)
    );
  });

  let wajibVisibleWarga = $derived(kepalaKeluarga.filter((w) => isWajibIuran(w)));

  function getMonthStats(fullMonth) {
    const total = wajibVisibleWarga.length;
    const unpaidWarga = [];
    let paidCount = 0;
    for (const w of wajibVisibleWarga) {
      if (isPaid(w.id_warga, fullMonth)) {
        paidCount += 1;
      } else {
        unpaidWarga.push(w);
      }
    }
    const allPaid = total > 0 && paidCount === total;
    const somePaid = paidCount > 0 && paidCount < total;
    return { total, paidCount, unpaidWarga, allPaid, somePaid };
  }

  function cellKey(id_warga, fullMonth) {
    return `${id_warga}-${tahun}-${fullMonth}`;
  }

  function findKasPayment(id_warga, fullMonth) {
    return appState.iuran.find(
      (tx) => tx.id_warga === id_warga && String(tx.tahun) === String(tahun) && tx.bulan === fullMonth
    );
  }

  function findTanpaKasPayment(id_warga, fullMonth) {
    return appState.ceklistTanpaKas.find(
      (item) => item.id_warga === id_warga && String(item.tahun) === String(tahun) && item.bulan === fullMonth
    );
  }

  function findPayment(id_warga, fullMonth) {
    return findKasPayment(id_warga, fullMonth) || findTanpaKasPayment(id_warga, fullMonth);
  }

  function isPaid(id_warga, fullMonth) {
    return Boolean(findPayment(id_warga, fullMonth));
  }

  async function toggleBayar(warga, fullMonth) {
    if (!isWajibIuran(warga)) return;
    const key = cellKey(warga.id_warga, fullMonth);
    if (busyCells[key]) return;
    busyCells[key] = true;

    const existing = findPayment(warga.id_warga, fullMonth);
    try {
      if (existing) {
        const res = await unceklistIuran({
          id_warga: warga.id_warga,
          bulan: fullMonth,
          tahun
        });
        appState.iuran = appState.iuran.filter(
          (tx) => !(tx.id_warga === warga.id_warga && String(tx.tahun) === String(tahun) && tx.bulan === fullMonth)
        );
        appState.ceklistTanpaKas = appState.ceklistTanpaKas.filter(
          (item) => !(item.id_warga === warga.id_warga && String(item.tahun) === String(tahun) && item.bulan === fullMonth)
        );
        if (res?.ringkasanKas) appState.ringkasanKas = res.ringkasanKas;
        showToast(`Iuran ${warga.nama} (${fullMonth} ${tahun}) dibatalkan.`, 'info', 2400);
      } else {
        const res = await ceklistBayarIuran({
          id_warga: warga.id_warga,
          bulan: fullMonth,
          tahun,
          tanpa_kas: modeTanpaKas
        });
        if (res?.tanpa_kas && res?.ceklistTanpaKasItem) {
          const alreadyExists = appState.ceklistTanpaKas.some(
            (item) => item.id_warga === warga.id_warga && String(item.tahun) === String(tahun) && item.bulan === fullMonth
          );
          if (!alreadyExists) {
            appState.ceklistTanpaKas.push(res.ceklistTanpaKasItem);
          }
          if (res?.ringkasanKas) appState.ringkasanKas = res.ringkasanKas;
          showToast('Berhasil menandai Lunas.', 'success', 2600);
        } else if (res?.item) {
          appState.iuran.unshift(res.item);
          if (res?.ringkasanKas) appState.ringkasanKas = res.ringkasanKas;
          const nominal = Number(res?.tarif_nominal ?? res?.item?.jumlah ?? appState.settings.nominal_iuran);
          showToast(`Iuran ${warga.nama} (${fullMonth} ${tahun}) LUNAS (${formatRupiah(nominal)}).`, 'success', 2800);
        }
      }
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui status pembayaran iuran.', 'danger');
    } finally {
      delete busyCells[key];
    }
  }

  function handleToggleMonth(m) {
    if (busyMonths[m.full]) return;
    const stats = getMonthStats(m.full);
    if (stats.total === 0) return;

    if (stats.allPaid) {
      const targetIds = wajibVisibleWarga.map((w) => w.id_warga);
      requestConfirm({
        title: 'Batalkan Ceklist Semua?',
        message: `Batalkan status lunas untuk ${stats.total} warga pada bulan ${m.full} ${tahun}?`,
        confirmText: 'Ya, Batalkan Semua',
        variant: 'danger',
        onConfirm: async () => {
          if (busyMonths[m.full]) return;
          busyMonths[m.full] = true;
          try {
            const res = await unceklistIuranBulk({
              id_warga_list: targetIds,
              bulan: m.full,
              tahun
            });
            const idSet = new Set(targetIds);
            appState.iuran = appState.iuran.filter(
              (tx) => !(idSet.has(tx.id_warga) && String(tx.tahun) === String(tahun) && tx.bulan === m.full)
            );
            appState.ceklistTanpaKas = appState.ceklistTanpaKas.filter(
              (item) => !(idSet.has(item.id_warga) && String(item.tahun) === String(tahun) && item.bulan === m.full)
            );
            if (res?.ringkasanKas) appState.ringkasanKas = res.ringkasanKas;
            showToast(`Iuran ${res?.deleted_count ?? stats.total} warga (${m.full} ${tahun}) dibatalkan.`, 'info', 2800);
          } catch (err) {
            showToast(err?.message || 'Gagal membatalkan ceklist iuran bulan ini.', 'danger');
          } finally {
            delete busyMonths[m.full];
          }
        }
      });
    } else {
      const targetWarga = stats.unpaidWarga;
      if (targetWarga.length === 0) return;
      const targetIds = targetWarga.map((w) => w.id_warga);
      const modeLabel = modeTanpaKas ? 'Tandai Lunas tanpa kas' : 'Catat Kas (sinkron ke Arus Kas)';
      requestConfirm({
        title: 'Ceklist Semua Iuran?',
        message: `Tandai lunas ${targetWarga.length} warga yang belum bayar untuk bulan ${m.full} ${tahun} dengan mode ${modeLabel}?`,
        confirmText: 'Ya, Tandai Lunas',
        variant: 'primary',
        onConfirm: async () => {
          if (busyMonths[m.full]) return;
          busyMonths[m.full] = true;
          try {
            const res = await ceklistBayarIuranBulk({
              id_warga_list: targetIds,
              bulan: m.full,
              tahun,
              tanpa_kas: modeTanpaKas
            });
            if (Array.isArray(res?.items) && res.items.length > 0) {
              const existingKeys = new Set(appState.iuran.map((tx) => `${tx.id_warga}-${tx.tahun}-${tx.bulan}`));
              const newItems = res.items.filter(
                (tx) => !existingKeys.has(`${tx.id_warga}-${tx.tahun}-${tx.bulan}`)
              );
              if (newItems.length > 0) {
                appState.iuran.unshift(...newItems);
              }
            }
            if (Array.isArray(res?.ceklistTanpaKasItems) && res.ceklistTanpaKasItems.length > 0) {
              const existingKeys = new Set(
                appState.ceklistTanpaKas.map((item) => `${item.id_warga}-${item.tahun}-${item.bulan}`)
              );
              const newItems = res.ceklistTanpaKasItems.filter(
                (item) => !existingKeys.has(`${item.id_warga}-${item.tahun}-${item.bulan}`)
              );
              if (newItems.length > 0) {
                appState.ceklistTanpaKas.push(...newItems);
              }
            }
            if (res?.ringkasanKas) appState.ringkasanKas = res.ringkasanKas;
            const processed = res?.processed_count ?? targetWarga.length;
            showToast(`Berhasil menandai lunas ${processed} warga (${m.full} ${tahun}).`, 'success', 2800);
          } catch (err) {
            showToast(err?.message || 'Gagal menandai lunas iuran bulan ini.', 'danger');
          } finally {
            delete busyMonths[m.full];
          }
        }
      });
    }
  }

  function countPaid(id_warga) {
    return MONTHS.filter((m) => isPaid(id_warga, m.full)).length;
  }

  function sumPaid(id_warga) {
    return MONTHS.reduce((acc, m) => {
      const kas = findKasPayment(id_warga, m.full);
      if (kas) return acc + Number(kas.jumlah || 0);
      const tanpaKas = findTanpaKasPayment(id_warga, m.full);
      if (tanpaKas) return acc + Number(tanpaKas.nominal ?? appState.settings.nominal_iuran ?? 0);
      return acc;
    }, 0);
  }
</script>

<!-- Year Pill Selector, Mode Toggle & Search -->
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

      <div class="ap-tabs" role="group" aria-label="Mode pencatatan ceklist iuran">
        <button
          type="button"
          class="ap-tab-btn"
          class:active={!modeTanpaKas}
          aria-pressed={!modeTanpaKas}
          onclick={() => (modeTanpaKas = false)}
        >
          <i class="fa-solid fa-wallet me-1"></i>Catat Kas (Normal)
        </button>
        <button
          type="button"
          class="ap-tab-btn"
          class:active={modeTanpaKas}
          aria-pressed={modeTanpaKas}
          onclick={() => (modeTanpaKas = true)}
        >
          <i class="fa-solid fa-check-double me-1"></i>Tandai Lunas (Sudah Masuk Saldo Awal)
        </button>
      </div>

      <div class="input-icon-wrap ap-search-input">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input type="text" class="form-control" placeholder="Cari kepala keluarga / rumah..." bind:value={search} />
      </div>
    </div>

    <div class="d-flex flex-wrap align-items-center gap-2">
      <div class="ap-well px-3 py-2 small text-ink-secondary tabular-nums d-inline-flex align-items-center gap-2">
        <i class="fa-solid fa-house-user text-accent"></i>
        <span>
          <b class="text-ink">{wajibIuranList.length}</b> Wajib Iuran
          {#if bebasIuranList.length > 0}
            • <b class="text-ink">{bebasIuranList.length}</b> Bebas/Kosong
          {/if}
        </span>
      </div>

      {#if showNonWajib || hiddenNonWajibCount > 0}
        <button
          type="button"
          class="btn btn-sm {showNonWajib ? 'btn-soft-accent' : 'btn-surface'} px-3 py-2"
          aria-pressed={showNonWajib}
          onclick={() => (showNonWajib = !showNonWajib)}
        >
          <i class="fa-solid {showNonWajib ? 'fa-eye-slash' : 'fa-eye'} me-1"></i>
          {showNonWajib ? 'Sembunyikan Bebas/Kosong' : 'Tampilkan Bebas Iuran / Kosong'}
        </button>
      {/if}

      <div class="ap-well px-3 py-2 small text-ink-secondary">
        <i class="fa-solid fa-circle-info text-accent me-1"></i>
        Tarif default: <b class="text-ink tabular-nums">{formatRupiah(appState.settings.nominal_iuran)}</b>/bln •
        {modeTanpaKas ? 'Tidak menambah Arus Kas' : 'Sinkron otomatis ke Arus Kas'}
      </div>
    </div>
  </div>
  {#if modeTanpaKas}
    <div class="px-3 pb-3 pt-0">
      <div
        class="ap-well px-3 py-2 small text-ink-secondary d-flex align-items-center gap-2"
        style="border-left: 3px solid var(--amber);"
      >
        <i class="fa-solid fa-circle-info text-warning"></i>
        <span>
          Mode aktif: klik sel untuk menandai <b class="text-ink">Lunas</b> tanpa menambah
          <b class="text-ink">Pemasukan Iuran</b> maupun <b class="text-ink">Total Saldo Kas</b>.
        </span>
      </div>
    </div>
  {/if}
</div>

<!-- 12-Month Matrix -->
<div class="ap-table-wrap">
  <div class="d-md-none px-3 py-2 small text-ink-muted border-bottom" style="border-color: var(--border-subtle) !important; font-size: 0.72rem;">
    <i class="fa-solid fa-arrows-left-right me-1"></i>Geser ke samping untuk melihat 12 bulan (kolom nama tetap menempel)
  </div>
  <div class="table-responsive">
    <table class="table ap-table table-hover ceklist-table">
      <thead class="text-center">
        <tr>
          <th class="text-start" style="min-width: 190px;">Kepala Keluarga</th>
          <th>Lunas</th>
          <th>Sisa</th>
          {#each MONTHS as m (m.key)}
            {@const stats = getMonthStats(m.full)}
            <th class="ceklist-th-month">
              <div class="ceklist-th-month-inner">
                <span>{m.label}</span>
                <input
                  type="checkbox"
                  class="ceklist-checkbox ceklist-checkbox-all"
                  checked={stats.allPaid}
                  indeterminate={stats.somePaid}
                  disabled={stats.total === 0 || Boolean(busyMonths[m.full])}
                  aria-label={stats.allPaid
                    ? `Batalkan semua iuran bulan ${m.full} ${tahun}`
                    : `Ceklist semua iuran bulan ${m.full} ${tahun}`}
                  title={stats.allPaid
                    ? `Batalkan semua (${stats.paidCount}/${stats.total} lunas)`
                    : `Ceklist semua (${stats.paidCount}/${stats.total} lunas)`}
                  onclick={(e) => {
                    e.preventDefault();
                    handleToggleMonth(m);
                  }}
                />
              </div>
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each kepalaKeluarga as w (w.id_warga)}
          {@const wajib = isWajibIuran(w)}
          {@const katIuran = getKategoriIuran(w)}
          {@const paid = wajib ? countPaid(w.id_warga) : 0}
          {@const sisa = wajib ? 12 - paid : 0}
          {@const paidAmount = wajib ? sumPaid(w.id_warga) : 0}
          <tr class:opacity-75={!wajib}>
            <td>
              <div class="d-flex align-items-center gap-2 flex-wrap">
                <span class="fw-semibold text-ink">{w.nama}</span>
                {#if !wajib}
                  <span class="ap-badge {getKategoriIuranBadgeClass(katIuran)}" style="font-size: 0.65rem; padding: 0.14rem 0.48rem;">
                    {katIuran}
                  </span>
                {/if}
              </div>
              <small class="text-ink-muted d-block">
                {w.no_rumah}{#if !wajib && w.keterangan_iuran} • {w.keterangan_iuran}{/if}
              </small>
            </td>
            <td class="text-center tabular-nums">
              {#if wajib}
                <div class="small text-ink-muted">{paid} Bln</div>
                <div class="fw-bold text-success small">{formatRupiah(paidAmount)}</div>
              {:else}
                <span class="ap-badge {getKategoriIuranBadgeClass(katIuran)}" style="font-size: 0.68rem;">
                  Bebas
                </span>
              {/if}
            </td>
            <td class="text-center tabular-nums">
              {#if wajib}
                <div class="small text-ink-muted">{sisa} Bln</div>
                <div class="fw-bold text-danger small">{formatRupiah(sisa * appState.settings.nominal_iuran)}</div>
              {:else}
                <span class="small text-ink-muted">—</span>
              {/if}
            </td>
            {#each MONTHS as m (m.key)}
              {@const paidCell = wajib ? isPaid(w.id_warga, m.full) : false}
              <td class="text-center">
                {#if wajib}
                  <div class="ceklist-hit-area">
                    <input
                      type="checkbox"
                      class="ceklist-checkbox"
                      aria-label="Iuran {w.nama} bulan {m.full} {tahun}"
                      checked={paidCell}
                      disabled={Boolean(busyCells[cellKey(w.id_warga, m.full)]) || Boolean(busyMonths[m.full])}
                      onchange={() => toggleBayar(w, m.full)}
                    />
                    {#if paidCell}
                      <span class="ap-badge ap-badge-success" style="font-size: 0.65rem; padding: 0.12rem 0.4rem;">
                        Lunas
                      </span>
                    {/if}
                  </div>
                {:else}
                  <span
                    class="ap-badge {getKategoriIuranBadgeClass(katIuran)}"
                    style="font-size: 0.62rem; padding: 0.12rem 0.4rem;"
                    title="Tidak ditagih ({katIuran})"
                  >
                    {katIuran === 'Tidak Mampu' ? 'Bebas' : katIuran}
                  </span>
                {/if}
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
