<script>
  import { updateVisibilitasKeuangan } from '../api.js';
  import {
    appState,
    formatPrivateRupiah,
    isSuperAdmin,
    isWajibIuran,
    MONTHS,
    normalizeVisibilitasKeuangan,
    showToast
  } from '../store.svelte.js';

  let savingVis = $state(false);
  let vis = $derived(normalizeVisibilitasKeuangan(appState.settings.visibilitas_keuangan));
  let canManagePrivacy = $derived(isSuperAdmin());
  let anyVisible = $derived(vis.saldo_awal || vis.pemasukan_iuran || vis.kas_keluar || vis.sisa_saldo_kas);

  let saldoAwalRaw = $derived(appState.ringkasanKas?.saldo_awal);
  let totalPemasukanRaw = $derived(appState.ringkasanKas?.total_pemasukan);
  let totalPengeluaranRaw = $derived(appState.ringkasanKas?.total_pengeluaran);
  let sisaSaldoRaw = $derived(appState.ringkasanKas?.saldo_berjalan);

  let saldoAwal = $derived(saldoAwalRaw === null || saldoAwalRaw === undefined ? 0 : Number(saldoAwalRaw));
  let totalPemasukan = $derived(
    totalPemasukanRaw === null || totalPemasukanRaw === undefined ? 0 : Number(totalPemasukanRaw)
  );
  let totalPengeluaran = $derived(
    totalPengeluaranRaw === null || totalPengeluaranRaw === undefined ? 0 : Number(totalPengeluaranRaw)
  );
  let sisaSaldo = $derived(sisaSaldoRaw === null || sisaSaldoRaw === undefined ? 0 : Number(sisaSaldoRaw));
  let wargaAktif = $derived(appState.warga.filter((w) => (w.status_warga || 'Aktif') === 'Aktif'));
  let totalWarga = $derived(wargaAktif.length);
  let kkAktif = $derived(wargaAktif.filter((w) => w.posisi_keluarga === 'Kepala Keluarga'));
  let totalKK = $derived(kkAktif.length);
  let kkWajibIuran = $derived(kkAktif.filter((w) => isWajibIuran(w)));
  let totalWajibIuran = $derived(kkWajibIuran.length);
  let totalBebasIuran = $derived(Math.max(0, totalKK - totalWajibIuran));
  let aduanPending = $derived(appState.pengaduanSaran.filter((a) => a.status !== 'Selesai'));
  let suratPending = $derived(appState.permohonanSurat.filter((s) => s.status !== 'Selesai'));

  async function toggleVisibilitas(patch, message) {
    if (savingVis || !canManagePrivacy) return;
    savingVis = true;
    try {
      const res = await updateVisibilitasKeuangan(patch);
      if (res?.settings) {
        appState.settings = {
          ...res.settings,
          visibilitas_keuangan: normalizeVisibilitasKeuangan(res.settings.visibilitas_keuangan)
        };
      } else {
        appState.settings.visibilitas_keuangan = normalizeVisibilitasKeuangan({
          ...vis,
          ...patch
        });
      }
      showToast(message, 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal mengubah visibilitas keuangan.', 'danger');
    } finally {
      savingVis = false;
    }
  }

  function toggleAllSaldo() {
    const next = !anyVisible;
    toggleVisibilitas(
      {
        saldo_awal: next,
        pemasukan_iuran: next,
        kas_keluar: next,
        sisa_saldo_kas: next
      },
      next ? 'Semua nominal keuangan ditampilkan.' : 'Semua nominal keuangan disembunyikan.'
    );
  }

  let ratioKeluar = $derived(
    totalPemasukan > 0 ? Math.min(100, Math.round((totalPengeluaran / totalPemasukan) * 100)) : 0
  );
  let surplusPct = $derived(
    saldoAwal + totalPemasukan > 0
      ? Math.round((sisaSaldo / (saldoAwal + totalPemasukan)) * 100)
      : 0
  );

  // Monthly cashflow aggregation (Jan..Jun or 6 months with data)
  let monthlySeries = $derived.by(() => {
    const months6 = MONTHS.slice(0, 6);
    const data = months6.map((m, idx) => {
      const monthNum = String(idx + 1).padStart(2, '0');
      const masuk = appState.iuran
        .filter((i) => i.bulan === m.full || String(i.tanggal_bayar || '').slice(5, 7) === monthNum)
        .reduce((sum, i) => sum + Number(i.jumlah || 0), 0);
      const keluar = appState.kasKeluar
        .filter((k) => String(k.tanggal_keluar || '').slice(5, 7) === monthNum)
        .reduce((sum, k) => sum + Number(k.jumlah || 0), 0);
      return { label: m.label, full: m.full, masuk, keluar };
    });
    const maxVal = Math.max(100000, ...data.map((d) => Math.max(d.masuk, d.keluar)));
    return { data, maxVal };
  });

  // Build smooth SVG path helpers for the 520x190 chart
  function buildPoints(values, maxVal) {
    const w = 500;
    const h = 150;
    const padX = 24;
    const padY = 18;
    const step = values.length > 1 ? (w - padX * 2) / (values.length - 1) : 0;
    return values.map((v, i) => ({
      x: padX + i * step,
      y: padY + (1 - v / maxVal) * (h - padY * 2),
      val: v
    }));
  }

  function buildSplinePath(pts) {
    if (!pts.length) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  }

  function buildAreaPath(pts) {
    if (!pts.length) return '';
    const line = buildSplinePath(pts);
    const last = pts[pts.length - 1];
    const first = pts[0];
    return `${line} L ${last.x} 160 L ${first.x} 160 Z`;
  }

  let masukPts = $derived(
    buildPoints(
      monthlySeries.data.map((d) => d.masuk),
      monthlySeries.maxVal
    )
  );
  let keluarPts = $derived(
    buildPoints(
      monthlySeries.data.map((d) => d.keluar),
      monthlySeries.maxVal
    )
  );

  // Target Iuran Bulanan (latest month that has iuran, fallback Januari)
  let targetIuranStats = $derived.by(() => {
    const targetBulan = appState.iuran[0]?.bulan || appState.ceklistTanpaKas[0]?.bulan || 'Januari';
    const nominal = Number(appState.settings.nominal_iuran || 50000);
    const wajibIdSet = new Set(kkWajibIuran.map((w) => w.id_warga));
    const paidIds = new Set([
      ...appState.iuran
        .filter((i) => i.bulan === targetBulan && i.id_warga && i.id_warga !== 'EXTERNAL' && wajibIdSet.has(i.id_warga))
        .map((i) => i.id_warga),
      ...appState.ceklistTanpaKas
        .filter((c) => c.bulan === targetBulan && c.id_warga && c.id_warga !== 'EXTERNAL' && wajibIdSet.has(c.id_warga))
        .map((c) => c.id_warga)
    ]);
    const paidCount = paidIds.size;
    const targetCount = Math.max(totalWajibIuran, 1);
    const pct = totalWajibIuran > 0 ? Math.min(100, Math.round((paidCount / targetCount) * 100)) : 0;
    return {
      bulan: targetBulan,
      paidCount,
      targetCount: totalWajibIuran,
      pct,
      terkumpul: paidCount * nominal,
      targetDana: totalWajibIuran * nominal
    };
  });

  // Mini sparkline bars for KPI cards
  const sparkSaldoAwal = [50, 58, 62, 66, 70, 78, 84];
  const sparkMasuk = [35, 55, 42, 70, 62, 88, 76];
  const sparkKeluar = [48, 30, 52, 28, 40, 24, 34];
  const sparkSaldo = [40, 48, 56, 65, 72, 82, 94];
</script>

<!-- Gradient Welcome Hero Banner (Able Pro Signature) -->
<div class="ap-welcome-banner mb-4">
  <svg class="ap-welcome-wave" viewBox="0 0 1200 220" preserveAspectRatio="none" aria-hidden="true">
    <path
      d="M0,160 C240,220 420,60 720,120 C960,170 1080,80 1200,110 L1200,220 L0,220 Z"
      fill="#ffffff"
    />
    <circle cx="1060" cy="48" r="90" fill="#ffffff" fill-opacity="0.22" />
    <circle cx="940" cy="180" r="60" fill="#ffffff" fill-opacity="0.16" />
  </svg>

  <div class="position-relative row align-items-center g-3">
    <div class="col-12 col-lg-7">
      <div class="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill mb-2" style="background: rgba(255,255,255,0.16); font-size: 0.76rem; font-weight: 600;">
        <i class="fa-solid fa-wand-magic-sparkles"></i>
        <span>Ringkasan Kas {appState.settings.rt_name}</span>
      </div>
      <h3 class="fw-bold font-display mb-1">Selamat Datang, {appState.user?.fullname || 'Pengurus'}</h3>
      <p class="mb-0 opacity-75 small" style="max-width: 540px;">
        Saldo kas saat ini sebesar <strong class="text-white tabular-nums">{formatPrivateRupiah(sisaSaldoRaw, vis.sisa_saldo_kas)}</strong> dari
        <strong class="text-white tabular-nums">{totalWarga} warga aktif</strong> ({totalKK} KK{#if totalBebasIuran > 0}, {totalWajibIuran} wajib iuran{/if}). Pantau pemasukan, pengeluaran, dan layanan warga secara real-time.
      </p>
    </div>
    <div class="col-12 col-lg-5 d-flex flex-wrap justify-content-lg-end gap-2">
      {#if canManagePrivacy}
        <button
          type="button"
          class="btn fw-semibold px-3 py-2 rounded-3 text-white"
          style="background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.28);"
          disabled={savingVis}
          aria-label={anyVisible ? 'Sembunyikan semua nominal saldo' : 'Tampilkan semua nominal saldo'}
          onclick={toggleAllSaldo}
        >
          <i class="fa-solid {anyVisible ? 'fa-eye-slash' : 'fa-eye'} me-1"></i>
          {anyVisible ? 'Sembunyikan Saldo' : 'Tampilkan Saldo'}
        </button>
      {/if}
      <button
        type="button"
        class="btn bg-white text-dark fw-semibold px-3 py-2 rounded-3 shadow-sm"
        onclick={() => (appState.activePage = 'arus-kas')}
      >
        <i class="fa-solid fa-plus-circle text-accent me-1"></i> Catat Iuran
      </button>
      <button
        type="button"
        class="btn fw-semibold px-3 py-2 rounded-3 text-white"
        style="background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.28);"
        onclick={() => (appState.activePage = 'ceklist-iuran')}
      >
        <i class="fa-solid fa-square-check me-1"></i> Ceklist Bulanan
      </button>
    </div>
  </div>
</div>

<!-- 4 Able Pro Signature Financial KPI Cards with Inner Well & SVG Sparklines -->
<div class="row g-3 mb-4">
  <!-- KPI 1: Saldo Awal Terima -->
  <div class="col-12 col-sm-6 col-xl-3">
    <div class="ap-kpi-card">
      <div class="d-flex align-items-center justify-content-between gap-2">
        <div class="d-flex align-items-center gap-2">
          <div class="ap-kpi-icon amber">
            <i class="fa-solid fa-hand-holding-dollar"></i>
          </div>
          <span class="fw-semibold small text-ink-secondary">Saldo Awal Terima</span>
        </div>
        <div class="d-flex align-items-center gap-1">
          <span class="ap-badge ap-badge-warning">Serah Terima</span>
          {#if canManagePrivacy}
            <button
              type="button"
              class="btn-icon-sm"
              aria-label={vis.saldo_awal ? 'Sembunyikan Saldo Awal Terima' : 'Tampilkan Saldo Awal Terima'}
              title={vis.saldo_awal ? 'Sembunyikan Saldo Awal Terima' : 'Tampilkan Saldo Awal Terima'}
              disabled={savingVis}
              onclick={() =>
                toggleVisibilitas(
                  { saldo_awal: !vis.saldo_awal },
                  !vis.saldo_awal ? 'Saldo Awal Terima ditampilkan.' : 'Saldo Awal Terima disembunyikan.'
                )}
            >
              <i class="fa-solid {vis.saldo_awal ? 'fa-eye-slash' : 'fa-eye'} small"></i>
            </button>
          {/if}
        </div>
      </div>
      <div class="ap-kpi-well">
        <svg width="62" height="34" viewBox="0 0 62 34" aria-hidden="true">
          {#each sparkSaldoAwal as val, idx}
            <rect
              x={idx * 9}
              y={34 - Math.round((val / 100) * 32)}
              width="6"
              height={Math.round((val / 100) * 32)}
              rx="2.5"
              fill="var(--amber)"
              opacity={idx === sparkSaldoAwal.length - 1 ? 1 : 0.45}
            />
          {/each}
        </svg>
        <div class="text-end min-w-0">
          <div class="fw-bold font-display text-ink tabular-nums" style="font-size: 1.05rem;">
            {formatPrivateRupiah(saldoAwalRaw, vis.saldo_awal)}
          </div>
          <small class="text-ink-muted fw-medium" style="font-size: 0.72rem;">
            Dana estafet pengurus
          </small>
        </div>
      </div>
    </div>
  </div>

  <!-- KPI 2: Pemasukan Iuran -->
  <div class="col-12 col-sm-6 col-xl-3">
    <div class="ap-kpi-card">
      <div class="d-flex align-items-center justify-content-between gap-2">
        <div class="d-flex align-items-center gap-2">
          <div class="ap-kpi-icon emerald">
            <i class="fa-solid fa-wallet"></i>
          </div>
          <span class="fw-semibold small text-ink-secondary">Pemasukan Iuran</span>
        </div>
        <div class="d-flex align-items-center gap-1">
          <span class="ap-badge ap-badge-success tabular-nums">+{appState.iuran.length} Tx</span>
          {#if canManagePrivacy}
            <button
              type="button"
              class="btn-icon-sm"
              aria-label={vis.pemasukan_iuran ? 'Sembunyikan Pemasukan Iuran' : 'Tampilkan Pemasukan Iuran'}
              title={vis.pemasukan_iuran ? 'Sembunyikan Pemasukan Iuran' : 'Tampilkan Pemasukan Iuran'}
              disabled={savingVis}
              onclick={() =>
                toggleVisibilitas(
                  { pemasukan_iuran: !vis.pemasukan_iuran },
                  !vis.pemasukan_iuran ? 'Pemasukan Iuran ditampilkan.' : 'Pemasukan Iuran disembunyikan.'
                )}
            >
              <i class="fa-solid {vis.pemasukan_iuran ? 'fa-eye-slash' : 'fa-eye'} small"></i>
            </button>
          {/if}
        </div>
      </div>
      <div class="ap-kpi-well">
        <svg width="62" height="34" viewBox="0 0 62 34" aria-hidden="true">
          {#each sparkMasuk as val, idx}
            <rect
              x={idx * 9}
              y={34 - Math.round((val / 100) * 32)}
              width="6"
              height={Math.round((val / 100) * 32)}
              rx="2.5"
              fill="var(--emerald)"
              opacity={idx === sparkMasuk.length - 1 ? 1 : 0.45}
            />
          {/each}
        </svg>
        <div class="text-end min-w-0">
          <div class="fw-bold font-display text-ink tabular-nums" style="font-size: 1.05rem;">
            {formatPrivateRupiah(totalPemasukanRaw, vis.pemasukan_iuran)}
          </div>
          <small class="text-success fw-semibold" style="font-size: 0.72rem;">
            <i class="fa-solid fa-arrow-trend-up me-1"></i>Iuran &amp; tunggakan masuk
          </small>
        </div>
      </div>
    </div>
  </div>

  <!-- KPI 3: Kas Keluar -->
  <div class="col-12 col-sm-6 col-xl-3">
    <div class="ap-kpi-card">
      <div class="d-flex align-items-center justify-content-between gap-2">
        <div class="d-flex align-items-center gap-2">
          <div class="ap-kpi-icon rose">
            <i class="fa-solid fa-arrow-up-from-bracket"></i>
          </div>
          <span class="fw-semibold small text-ink-secondary">Kas Keluar</span>
        </div>
        <div class="d-flex align-items-center gap-1">
          <span class="ap-badge ap-badge-danger tabular-nums">{vis.kas_keluar && vis.pemasukan_iuran ? `${ratioKeluar}%` : '••%'}</span>
          {#if canManagePrivacy}
            <button
              type="button"
              class="btn-icon-sm"
              aria-label={vis.kas_keluar ? 'Sembunyikan Kas Keluar' : 'Tampilkan Kas Keluar'}
              title={vis.kas_keluar ? 'Sembunyikan Kas Keluar' : 'Tampilkan Kas Keluar'}
              disabled={savingVis}
              onclick={() =>
                toggleVisibilitas(
                  { kas_keluar: !vis.kas_keluar },
                  !vis.kas_keluar ? 'Kas Keluar ditampilkan.' : 'Kas Keluar disembunyikan.'
                )}
            >
              <i class="fa-solid {vis.kas_keluar ? 'fa-eye-slash' : 'fa-eye'} small"></i>
            </button>
          {/if}
        </div>
      </div>
      <div class="ap-kpi-well">
        <svg width="62" height="34" viewBox="0 0 62 34" aria-hidden="true">
          {#each sparkKeluar as val, idx}
            <rect
              x={idx * 9}
              y={34 - Math.round((val / 100) * 32)}
              width="6"
              height={Math.round((val / 100) * 32)}
              rx="2.5"
              fill="var(--rose)"
              opacity={idx === sparkKeluar.length - 1 ? 1 : 0.45}
            />
          {/each}
        </svg>
        <div class="text-end min-w-0">
          <div class="fw-bold font-display text-ink tabular-nums" style="font-size: 1.05rem;">
            {formatPrivateRupiah(totalPengeluaranRaw, vis.kas_keluar)}
          </div>
          <small class="text-danger fw-semibold" style="font-size: 0.72rem;">
            {appState.kasKeluar.length} Pengeluaran
          </small>
        </div>
      </div>
    </div>
  </div>

  <!-- KPI 4: Total Saldo Kas -->
  <div class="col-12 col-sm-6 col-xl-3">
    <div class="ap-kpi-card">
      <div class="d-flex align-items-center justify-content-between gap-2">
        <div class="d-flex align-items-center gap-2">
          <div class="ap-kpi-icon accent">
            <i class="fa-solid fa-scale-balanced"></i>
          </div>
          <span class="fw-semibold small text-ink-secondary">Total Saldo Kas</span>
        </div>
        <div class="d-flex align-items-center gap-1">
          <span class="ap-badge ap-badge-accent tabular-nums">
            {vis.sisa_saldo_kas && vis.saldo_awal && vis.pemasukan_iuran ? `${surplusPct}%` : '••%'}
          </span>
          {#if canManagePrivacy}
            <button
              type="button"
              class="btn-icon-sm"
              aria-label={vis.sisa_saldo_kas ? 'Sembunyikan Total Saldo Kas' : 'Tampilkan Total Saldo Kas'}
              title={vis.sisa_saldo_kas ? 'Sembunyikan Total Saldo Kas' : 'Tampilkan Total Saldo Kas'}
              disabled={savingVis}
              onclick={() =>
                toggleVisibilitas(
                  { sisa_saldo_kas: !vis.sisa_saldo_kas },
                  !vis.sisa_saldo_kas ? 'Total Saldo Kas ditampilkan.' : 'Total Saldo Kas disembunyikan.'
                )}
            >
              <i class="fa-solid {vis.sisa_saldo_kas ? 'fa-eye-slash' : 'fa-eye'} small"></i>
            </button>
          {/if}
        </div>
      </div>
      <div class="ap-kpi-well">
        <svg width="62" height="34" viewBox="0 0 62 34" aria-hidden="true">
          {#each sparkSaldo as val, idx}
            <rect
              x={idx * 9}
              y={34 - Math.round((val / 100) * 32)}
              width="6"
              height={Math.round((val / 100) * 32)}
              rx="2.5"
              fill="var(--accent)"
              opacity={idx === sparkSaldo.length - 1 ? 1 : 0.42}
            />
          {/each}
        </svg>
        <div class="text-end min-w-0">
          <div class="fw-bold font-display text-accent tabular-nums" style="font-size: 1.05rem;">
            {formatPrivateRupiah(sisaSaldoRaw, vis.sisa_saldo_kas)}
          </div>
          <small class="text-ink-muted fw-medium" style="font-size: 0.72rem;">
            Saldo Awal + Masuk - Keluar
          </small>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- Row 2: Monthly Cashflow Area Chart + Target Iuran Widget -->
<div class="row g-4 mb-4">
  <div class="col-12 col-xl-8">
    <div class="ap-card h-100">
      <div class="ap-card-header flex-wrap">
        <div>
          <h6 class="fw-bold font-display mb-0 text-ink">Arus Kas Bulanan</h6>
          <small class="text-ink-muted">Perbandingan pemasukan iuran & pengeluaran kas (Semester 1)</small>
        </div>
        <div class="d-flex align-items-center gap-3 small">
          <span class="d-inline-flex align-items-center gap-1 text-ink-secondary fw-medium">
            <span class="rounded-circle d-inline-block" style="width: 9px; height: 9px; background: var(--accent);"></span>
            Pemasukan
          </span>
          <span class="d-inline-flex align-items-center gap-1 text-ink-secondary fw-medium">
            <span class="rounded-circle d-inline-block" style="width: 9px; height: 9px; background: var(--rose);"></span>
            Pengeluaran
          </span>
        </div>
      </div>
      <div class="ap-card-body">
        <div class="w-100 overflow-hidden">
          <svg viewBox="0 0 500 185" class="w-100" style="height: 215px;" role="img" aria-label="Grafik Arus Kas Bulanan">
            <defs>
              <linearGradient id="gradMasuk" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.30" />
                <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.01" />
              </linearGradient>
              <linearGradient id="gradKeluar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--rose)" stop-opacity="0.22" />
                <stop offset="100%" stop-color="var(--rose)" stop-opacity="0.01" />
              </linearGradient>
            </defs>

            <!-- Horizontal Grid -->
            {#each [28, 72, 116, 160] as gy}
              <line x1="16" y1={gy} x2="484" y2={gy} stroke="var(--border)" stroke-dasharray="4 4" stroke-width="1" />
            {/each}

            <!-- Area Fills -->
            <path d={buildAreaPath(masukPts)} fill="url(#gradMasuk)" />
            <path d={buildAreaPath(keluarPts)} fill="url(#gradKeluar)" />

            <!-- Spline Lines -->
            <path d={buildSplinePath(masukPts)} fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round" />
            <path d={buildSplinePath(keluarPts)} fill="none" stroke="var(--rose)" stroke-width="2.2" stroke-dasharray="5 3" stroke-linecap="round" />

            <!-- Data Points & Month Labels -->
            {#each monthlySeries.data as m, idx}
              <circle cx={masukPts[idx].x} cy={masukPts[idx].y} r="4" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.2">
                <title>{m.full} Pemasukan: {formatPrivateRupiah(m.masuk, vis.pemasukan_iuran)}</title>
              </circle>
              <circle cx={keluarPts[idx].x} cy={keluarPts[idx].y} r="3.5" fill="var(--bg-surface)" stroke="var(--rose)" stroke-width="2">
                <title>{m.full} Pengeluaran: {formatPrivateRupiah(m.keluar, vis.kas_keluar)}</title>
              </circle>
              <text
                x={masukPts[idx].x}
                y="178"
                text-anchor="middle"
                fill="var(--ink-muted)"
                font-size="11"
                font-weight="600"
              >
                {m.label}
              </text>
            {/each}
          </svg>
        </div>
      </div>
    </div>
  </div>

  <!-- Target Iuran Bulanan & Layanan Summary -->
  <div class="col-12 col-xl-4">
    <div class="ap-card h-100 d-flex flex-column">
      <div class="ap-card-header">
        <div>
          <h6 class="fw-bold font-display mb-0 text-ink">Target Iuran Bulanan</h6>
          <small class="text-ink-muted">
            Periode {targetIuranStats.bulan}{#if totalBebasIuran > 0} • {totalWajibIuran} Wajib, {totalBebasIuran} Bebas/Kosong{/if}
          </small>
        </div>
        <span class="ap-badge ap-badge-accent tabular-nums">{targetIuranStats.pct}%</span>
      </div>
      <div class="ap-card-body d-flex flex-column justify-content-between flex-grow-1 gap-3">
        <div>
          <div class="d-flex justify-content-between align-items-baseline mb-2">
            <span class="small text-ink-secondary">KK Wajib Iuran Bayar</span>
            <span class="fw-bold text-ink tabular-nums">
              {targetIuranStats.paidCount} / {targetIuranStats.targetCount} KK
            </span>
          </div>
          <div class="progress rounded-pill" style="height: 10px; background: var(--bg-well);">
            <div
              class="progress-bar rounded-pill"
              role="progressbar"
              style="width: {targetIuranStats.pct}%; background: var(--accent);"
              aria-valuenow={targetIuranStats.pct}
              aria-valuemin="0"
              aria-valuemax="100"
            ></div>
          </div>
          <div class="d-flex justify-content-between mt-2 small text-ink-muted tabular-nums">
            <span>Terkumpul: <b class="text-ink">{formatPrivateRupiah(targetIuranStats.terkumpul, vis.pemasukan_iuran)}</b></span>
            <span>Target: {formatPrivateRupiah(targetIuranStats.targetDana, vis.pemasukan_iuran)}</span>
          </div>
        </div>

        <div class="ap-well p-3">
          <div class="small fw-semibold text-ink mb-2">Antrean Layanan Warga</div>
          <div class="d-flex justify-content-between align-items-center py-1 small">
            <span class="text-ink-secondary"><i class="fa-regular fa-file-lines text-accent me-2"></i>Surat Pending</span>
            <span class="ap-badge {suratPending.length > 0 ? 'ap-badge-warning' : 'ap-badge-success'} tabular-nums">
              {suratPending.length} Tiket
            </span>
          </div>
          <div class="d-flex justify-content-between align-items-center py-1 small">
            <span class="text-ink-secondary"><i class="fa-solid fa-bullhorn text-danger me-2"></i>Aduan Pending</span>
            <span class="ap-badge {aduanPending.length > 0 ? 'ap-badge-danger' : 'ap-badge-success'} tabular-nums">
              {aduanPending.length} Tiket
            </span>
          </div>
        </div>

        <button
          type="button"
          class="btn btn-soft-accent w-100 py-2"
          onclick={() => (appState.activePage = 'ceklist-iuran')}
        >
          Buka Ceklist Iuran <i class="fa-solid fa-arrow-right ms-1"></i>
        </button>
      </div>
    </div>
  </div>
</div>

<!-- Row 3: Profil Warga Terkini & Aduan Pending -->
<div class="row g-4">
  <div class="col-12 col-xl-7">
    <div class="ap-card h-100 overflow-hidden">
      <div class="ap-card-header flex-wrap gap-2">
        <div>
          <div class="d-flex align-items-center gap-2 flex-wrap">
            <h6 class="fw-bold font-display mb-0 text-ink">Profil Warga Terkini</h6>
            <span class="ap-badge ap-badge-warning tabular-nums">{totalWarga} Jiwa • {totalKK} KK</span>
          </div>
          <small class="text-ink-muted">Menampilkan 5 warga terbaru</small>
        </div>
        <button type="button" class="btn btn-soft-accent btn-sm px-3" onclick={() => (appState.activePage = 'warga')}>
          Detail Warga
        </button>
      </div>
      <div class="table-responsive">
        <table class="table ap-table table-hover">
          <thead>
            <tr>
              <th>Nama</th>
              <th>Rumah</th>
              <th>Posisi</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {#each appState.warga.slice(0, 5) as w (w.id_warga)}
              <tr>
                <td>
                  <div class="d-flex align-items-center gap-2">
                    <span class="ap-avatar" style="width: 32px; height: 32px; font-size: 0.78rem;">
                      {w.nama.slice(0, 1).toUpperCase()}
                    </span>
                    <span class="fw-semibold text-ink">{w.nama}</span>
                  </div>
                </td>
                <td><span class="ap-badge ap-badge-neutral">{w.no_rumah}</span></td>
                <td class="small text-ink-secondary">{w.posisi_keluarga}</td>
                <td>
                  <span class="ap-badge {w.status_warga === 'Aktif' ? 'ap-badge-success' : 'ap-badge-warning'}">
                    {w.status_warga}
                  </span>
                </td>
              </tr>
            {:else}
              <tr>
                <td colspan="4" class="text-center py-4 text-ink-muted small">Belum ada data warga.</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <div class="col-12 col-xl-5">
    <div class="ap-card h-100 d-flex flex-column">
      <div class="ap-card-header">
        <div>
          <h6 class="fw-bold font-display mb-0 text-ink">Aduan Pending ({aduanPending.length})</h6>
          <small class="text-ink-muted">Laporan warga yang perlu ditindaklanjuti</small>
        </div>
        <button
          type="button"
          class="btn btn-soft-accent btn-sm px-3"
          onclick={() => (appState.activePage = 'layanan-warga')}
        >
          Kelola
        </button>
      </div>
      <div class="ap-card-body flex-grow-1">
        {#if aduanPending.length === 0}
          <div class="ap-well p-4 text-center">
            <i class="fa-regular fa-circle-check fa-2x text-success mb-2 d-block"></i>
            <div class="fw-semibold small text-ink">Semua aduan telah diselesaikan</div>
            <small class="text-ink-muted">Tidak ada tiket aduan yang menunggu saat ini.</small>
          </div>
        {:else}
          <div class="d-flex flex-column gap-2">
            {#each aduanPending as ad (ad.id_tiket)}
              <div class="ap-well p-3">
                <div class="d-flex justify-content-between align-items-center mb-1 gap-2">
                  <div class="fw-semibold small text-ink">
                    <i class="fa-solid fa-location-dot text-danger me-1"></i>
                    {ad.nama_pengadu}
                    <span class="text-ink-muted fw-normal">• {ad.lokasi_kejadian}</span>
                  </div>
                  <span class="ap-badge ap-badge-danger">{ad.status}</span>
                </div>
                <p class="small text-ink-secondary mb-0">{ad.detail_pengaduan}</p>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>
