<script>
  import { submitPublicPengaduan, submitPublicSurat } from '../api.js';
  import {
    appState,
    uiState,
    toggleTheme,
    formatPrivateRupiah,
    normalizeVisibilitasKeuangan,
    showToast
  } from '../store.svelte.js';

  let searchUmkm = $state('');
  let mobileNavOpen = $state(false);
  let activePublicModal = $state(null); // 'surat' | 'aduan' | null
  let submittingSurat = $state(false);
  let submittingAduan = $state(false);

  let suratForm = $state({
    nama_pemohon: '',
    nik_no_rumah: '',
    no_wa: '',
    jenis_layanan: ''
  });

  let aduanForm = $state({
    nama_pengadu: '',
    no_wa: '',
    jenis_layanan: 'Laporan Kebersihan',
    lokasi_kejadian: '',
    detail_pengaduan: ''
  });

  let totalWargaAktif = $derived(Number(appState.statsWarga?.total_aktif || 0));
  let totalLaki = $derived(Number(appState.statsWarga?.laki_laki || 0));
  let totalPerempuan = $derived(Number(appState.statsWarga?.perempuan || 0));
  let totalKK = $derived(Number(appState.statsWarga?.kepala_keluarga || 0));

  let vis = $derived(normalizeVisibilitasKeuangan(appState.settings.visibilitas_keuangan));
  let showCardArusKas = $derived(appState.settings?.setting_ui?.visible_card_arus_kas !== false);

  let totalPemasukanRaw = $derived(appState.ringkasanKas?.total_pemasukan);
  let totalPengeluaranRaw = $derived(appState.ringkasanKas?.total_pengeluaran);
  let totalSaldoRaw = $derived(appState.ringkasanKas?.saldo_berjalan);

  let totalPemasukan = $derived(
    totalPemasukanRaw === null || totalPemasukanRaw === undefined ? 0 : Number(totalPemasukanRaw)
  );
  let totalPengeluaran = $derived(
    totalPengeluaranRaw === null || totalPengeluaranRaw === undefined ? 0 : Number(totalPengeluaranRaw)
  );

  let rasioMasuk = $derived.by(() => {
    const sum = totalPemasukan + totalPengeluaran;
    return sum > 0 ? Math.round((totalPemasukan / sum) * 100) : 50;
  });

  let filteredUmkm = $derived(
    appState.umkm.filter(
      (u) =>
        u.status === 'Aktif' &&
        (String(u.nama_usaha || '').toLowerCase().includes(searchUmkm.toLowerCase()) ||
          String(u.nama_pemilik || '').toLowerCase().includes(searchUmkm.toLowerCase()) ||
          String(u.kategori_usaha || '').toLowerCase().includes(searchUmkm.toLowerCase()))
    )
  );

  let heroTitle = $derived(
    appState.settings.hero_title?.trim() || 'Bersama Warga, Membangun Lingkungan yang Nyaman dan Harmonis'
  );

  function openPublicModal(type) {
    if (type === 'surat') {
      suratForm.jenis_layanan = suratForm.jenis_layanan || appState.settings.kategori_surat[0] || 'Pembuatan KTP';
    }
    activePublicModal = type;
  }

  async function submitSurat(e) {
    e.preventDefault();
    if (submittingSurat) return;
    submittingSurat = true;
    try {
      const payload = {
        ...suratForm,
        jenis_layanan: suratForm.jenis_layanan || appState.settings.kategori_surat[0] || 'Pembuatan KTP'
      };
      const res = await submitPublicSurat(payload);
      suratForm = {
        nama_pemohon: '',
        nik_no_rumah: '',
        no_wa: '',
        jenis_layanan: appState.settings.kategori_surat[0] || 'Pembuatan KTP'
      };
      activePublicModal = null;
      const tiket = res?.item?.id_tiket ? ` (${res.item.id_tiket})` : '';
      showToast(`Permohonan surat${tiket} berhasil dikirim ke pengurus RT!`, 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal mengirim permohonan surat.', 'danger');
    } finally {
      submittingSurat = false;
    }
  }

  async function submitAduan(e) {
    e.preventDefault();
    if (submittingAduan) return;
    submittingAduan = true;
    try {
      const res = await submitPublicPengaduan(aduanForm);
      aduanForm = {
        nama_pengadu: '',
        no_wa: '',
        jenis_layanan: 'Laporan Kebersihan',
        lokasi_kejadian: '',
        detail_pengaduan: ''
      };
      activePublicModal = null;
      const tiket = res?.item?.id_tiket ? ` (${res.item.id_tiket})` : '';
      showToast(`Pengaduan / saran${tiket} berhasil dikirim. Terima kasih atas partisipasi Anda!`, 'success');
    } catch (err) {
      showToast(err?.message || 'Gagal mengirim pengaduan.', 'danger');
    } finally {
      submittingAduan = false;
    }
  }

  $effect(() => {
    function onKey(e) {
      if (e.key === 'Escape') {
        if (activePublicModal) activePublicModal = null;
        else if (mobileNavOpen) mobileNavOpen = false;
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
</script>

<!-- Frosted-Glass Sticky Navbar -->
<nav class="navbar navbar-expand-lg landing-nav sticky-top">
  <div class="container py-1 d-flex align-items-center justify-content-between gap-2 flex-nowrap">
    <button
      type="button"
      class="navbar-brand btn btn-link text-decoration-none d-flex align-items-center gap-2 p-0 m-0 border-0 min-w-0 flex-shrink-1 overflow-hidden"
      ondblclick={() => (appState.showLoginModal = true)}
      title="Klik 2x untuk Login Pengurus"
    >
      <span class="ap-brand-mark">
        <i class="fa-solid fa-hotel"></i>
      </span>
      <div class="text-start min-w-0">
        <div class="fw-bold font-display text-ink lh-1 text-truncate" style="font-size: 0.96rem;">
          {appState.settings.rt_name}
        </div>
        <small class="text-ink-muted text-uppercase d-block text-truncate" style="font-size: 0.62rem; letter-spacing: 0.04em;">
          {appState.settings.rt_sub}
        </small>
      </div>
    </button>

    <div class="d-flex align-items-center gap-1 gap-sm-2 flex-shrink-0">
      <a href="#section-info" class="btn btn-surface btn-sm d-none d-lg-inline-flex">Informasi</a>
      <a href="#section-transparansi" class="btn btn-surface btn-sm d-none d-md-inline-flex">
        {showCardArusKas ? 'Transparansi Kas' : 'Inventaris Aset'}
      </a>
      <a href="#section-umkm" class="btn btn-surface btn-sm d-none d-md-inline-flex">UMKM Warga</a>

      <button
        type="button"
        class="btn-icon"
        style="width: 34px; height: 34px;"
        aria-label="Ganti Mode Gelap atau Terang"
        title={uiState.theme === 'dark' ? 'Beralih ke Light Mode' : 'Beralih ke Dark Mode'}
        onclick={toggleTheme}
      >
        <i class="fa-solid {uiState.theme === 'dark' ? 'fa-sun text-warning' : 'fa-moon'} small"></i>
      </button>

      <button
        type="button"
        class="btn btn-primary btn-sm px-2 px-sm-3 py-2 text-nowrap"
        onclick={() => (appState.showLoginModal = true)}
      >
        <i class="fa-solid fa-lock me-1"></i><span class="d-none d-sm-inline">Login Pengurus</span><span class="d-sm-none">Login</span>
      </button>

      <button
        type="button"
        class="btn-icon d-md-none"
        style="width: 34px; height: 34px;"
        aria-label={mobileNavOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
        aria-expanded={mobileNavOpen}
        onclick={() => (mobileNavOpen = !mobileNavOpen)}
      >
        <i class="fa-solid {mobileNavOpen ? 'fa-xmark' : 'fa-bars'} small"></i>
      </button>
    </div>
  </div>

  {#if mobileNavOpen}
    <div class="landing-mobile-menu d-md-none w-100">
      <div class="container d-flex flex-column gap-1">
        <a href="#section-info" class="landing-mobile-link" onclick={() => (mobileNavOpen = false)}>
          <span><i class="fa-solid fa-bullhorn text-accent me-2"></i>Informasi &amp; Pengumuman</span>
          <i class="fa-solid fa-chevron-right small text-ink-muted"></i>
        </a>
        <a href="#section-transparansi" class="landing-mobile-link" onclick={() => (mobileNavOpen = false)}>
          <span>
            <i class="fa-solid {showCardArusKas ? 'fa-wallet' : 'fa-boxes-stacked'} text-accent me-2"></i>
            {showCardArusKas ? 'Transparansi Kas & Aset' : 'Inventaris Aset RT/RW'}
          </span>
          <i class="fa-solid fa-chevron-right small text-ink-muted"></i>
        </a>
        <a href="#section-umkm" class="landing-mobile-link" onclick={() => (mobileNavOpen = false)}>
          <span><i class="fa-solid fa-store text-accent me-2"></i>Direktori UMKM Warga</span>
          <i class="fa-solid fa-chevron-right small text-ink-muted"></i>
        </a>
      </div>
    </div>
  {/if}
</nav>

<!-- Notus + Able Pro Gradient Hero -->
<section class="landing-hero">
  <svg class="ap-welcome-wave" viewBox="0 0 1440 320" preserveAspectRatio="none" aria-hidden="true">
    <path
      fill="#ffffff"
      d="M0,224L60,213.3C120,203,240,181,360,186.7C480,192,600,224,720,213.3C840,203,960,149,1080,144C1200,139,1320,181,1380,202.7L1440,224L1440,320L0,320Z"
    />
  </svg>

  <div class="container position-relative">
    <div class="row align-items-center g-4">
      <div class={showCardArusKas ? 'col-12 col-lg-8' : 'col-12 col-lg-9'}>
        <span
          class="landing-hero-badge d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill mb-3 small fw-semibold"
          style="background: rgba(255,255,255,0.16); backdrop-filter: blur(6px);"
        >
          <i class="fa-solid fa-shield-heart flex-shrink-0"></i>
          <span>Portal Transparansi &amp; Layanan Warga {appState.settings.rt_name}</span>
        </span>
        <h1 class="landing-hero-title mb-3">{heroTitle}</h1>
        <p class="opacity-75 fs-6 mb-4" style="max-width: 600px;">
          {appState.settings.hero_subtitle}
        </p>
        <div class="d-flex flex-wrap gap-2 landing-hero-actions">
          {#if showCardArusKas}
            <a href="#section-transparansi" class="btn bg-white text-dark fw-bold px-4 py-2 rounded-3 shadow-sm">
              <i class="fa-solid fa-wallet text-accent me-2"></i>Lihat Transparansi Kas
            </a>
            <button
              type="button"
              class="btn fw-semibold px-4 py-2 rounded-3 text-white"
              style="background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.32);"
              onclick={() => openPublicModal('surat')}
            >
              <i class="fa-solid fa-file-signature me-2"></i>Ajukan Surat
            </button>
          {:else}
            <button
              type="button"
              class="btn bg-white text-dark fw-bold px-4 py-2 rounded-3 shadow-sm"
              onclick={() => openPublicModal('surat')}
            >
              <i class="fa-solid fa-file-signature text-accent me-2"></i>Ajukan Surat
            </button>
            <a
              href="#section-transparansi"
              class="btn fw-semibold px-4 py-2 rounded-3 text-white"
              style="background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.32);"
            >
              <i class="fa-solid fa-boxes-stacked me-2"></i>Lihat Inventaris Aset
            </a>
          {/if}
        </div>
      </div>

      {#if showCardArusKas}
        <!-- Compact Mobile/Tablet Saldo Kas Summary -->
        <div class="col-12 d-lg-none">
          <div
            class="p-3 rounded-4"
            style="background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.22); backdrop-filter: blur(10px);"
          >
            <div class="d-flex justify-content-between align-items-baseline gap-2 mb-2">
              <span class="small opacity-75">Saldo Kas Terbuka</span>
              <span class="fs-5 fw-bold font-display tabular-nums">{formatPrivateRupiah(totalSaldoRaw, vis.sisa_saldo_kas)}</span>
            </div>
            <div class="row g-2 border-top pt-2 small opacity-90" style="border-color: rgba(255,255,255,0.2) !important;">
              <div class="col-6">
                <div class="opacity-75" style="font-size: 0.72rem;">Pemasukan</div>
                <strong class="tabular-nums">{formatPrivateRupiah(totalPemasukanRaw, vis.pemasukan_iuran)}</strong>
              </div>
              <div class="col-6 text-end">
                <div class="opacity-75" style="font-size: 0.72rem;">Pengeluaran</div>
                <strong class="tabular-nums">{formatPrivateRupiah(totalPengeluaranRaw, vis.kas_keluar)}</strong>
              </div>
            </div>
          </div>
        </div>

        <div class="col-12 col-lg-4 d-none d-lg-block">
          <div
            class="p-4 rounded-4"
            style="background: rgba(255,255,255,0.13); border: 1px solid rgba(255,255,255,0.22); backdrop-filter: blur(10px);"
          >
            <div class="small opacity-75 mb-1">Saldo Kas Terbuka</div>
            <div class="fs-2 fw-bold font-display tabular-nums mb-3">{formatPrivateRupiah(totalSaldoRaw, vis.sisa_saldo_kas)}</div>
            <div class="d-flex justify-content-between small opacity-90 border-top pt-2" style="border-color: rgba(255,255,255,0.2) !important;">
              <span>Pemasukan</span>
              <strong class="tabular-nums">{formatPrivateRupiah(totalPemasukanRaw, vis.pemasukan_iuran)}</strong>
            </div>
            <div class="d-flex justify-content-between small opacity-90 pt-1">
              <span>Pengeluaran</span>
              <strong class="tabular-nums">{formatPrivateRupiah(totalPengeluaranRaw, vis.kas_keluar)}</strong>
            </div>
          </div>
        </div>
      {/if}
    </div>
  </div>
</section>

<!-- Overlapping Bento Stats & Layanan Cepat -->
<div class="container landing-overlap mb-5">
  <div class="row g-4">
    <div class="col-12 col-lg-7">
      <div class="ap-card p-4 h-100">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <div class="fw-bold font-display text-ink">
            <i class="fa-solid fa-users text-accent me-2"></i>Statistik Keanggotaan Warga
          </div>
          <span class="ap-badge ap-badge-success">Data Aktif</span>
        </div>
        <div class="row g-3 text-center">
          <div class="col-6 col-sm-3">
            <div class="ap-well p-3">
              <small class="text-ink-muted d-block mb-1">Total Warga</small>
              <span class="fw-bold font-display fs-3 text-ink tabular-nums">{totalWargaAktif}</span>
            </div>
          </div>
          <div class="col-6 col-sm-3">
            <div class="ap-well p-3">
              <small class="text-ink-muted d-block mb-1">Laki-laki</small>
              <span class="fw-bold font-display fs-3 text-accent tabular-nums">{totalLaki}</span>
            </div>
          </div>
          <div class="col-6 col-sm-3">
            <div class="ap-well p-3">
              <small class="text-ink-muted d-block mb-1">Perempuan</small>
              <span class="fw-bold font-display fs-3 text-danger tabular-nums">{totalPerempuan}</span>
            </div>
          </div>
          <div class="col-6 col-sm-3">
            <div class="ap-well p-3">
              <small class="text-ink-muted d-block mb-1">Kepala Keluarga</small>
              <span class="fw-bold font-display fs-3 text-success tabular-nums">{totalKK}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="col-12 col-lg-5">
      <div class="ap-card p-4 h-100 d-flex flex-column justify-content-between">
        <div class="fw-bold font-display text-ink mb-3">
          <i class="fa-solid fa-bolt text-warning me-2"></i>Layanan Cepat Warga
        </div>
        <div class="row g-3">
          <div class="col-6">
            <button type="button" class="service-tile w-100" onclick={() => openPublicModal('surat')}>
              <span class="ap-kpi-icon accent mx-auto mb-2">
                <i class="fa-solid fa-file-invoice"></i>
              </span>
              <div class="fw-semibold small text-ink">Ajukan Surat</div>
              <small class="text-ink-muted" style="font-size: 0.72rem;">Pengantar RT/RW</small>
            </button>
          </div>
          <div class="col-6">
            <button type="button" class="service-tile w-100" onclick={() => openPublicModal('aduan')}>
              <span class="ap-kpi-icon emerald mx-auto mb-2">
                <i class="fa-solid fa-headset"></i>
              </span>
              <div class="fw-semibold small text-ink">Pengaduan</div>
              <small class="text-ink-muted" style="font-size: 0.72rem;">Aspirasi & Laporan</small>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<div class="container pb-5">
  <!-- 3-Column Informasi RT Bento -->
  <section id="section-info" class="row g-4 mb-5">
    <div class="col-12 col-md-4">
      <div class="ap-card h-100">
        <div class="ap-card-header">
          <span class="fw-bold font-display text-ink">
            <i class="fa-solid fa-calendar-day text-accent me-2"></i>Jadwal Kegiatan
          </span>
          <span class="ap-badge ap-badge-accent tabular-nums">{appState.agenda.length}</span>
        </div>
        <div class="p-3 d-flex flex-column gap-2">
          {#each appState.agenda as ag (ag.id_agenda)}
            <div class="ap-well p-3">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <span class="ap-badge ap-badge-accent" style="font-size: 0.66rem;">{ag.kategori}</span>
                <span class="text-ink-muted" style="font-size: 0.7rem;">{ag.status}</span>
              </div>
              <div class="fw-semibold small text-ink">{ag.judul_kegiatan}</div>
              <div class="text-ink-muted mt-1" style="font-size: 0.75rem;">
                <i class="fa-regular fa-clock me-1"></i>{ag.tanggal_jam} • {ag.lokasi}
              </div>
            </div>
          {:else}
            <div class="text-center py-4 text-ink-muted small">Belum ada agenda terjadwal.</div>
          {/each}
        </div>
      </div>
    </div>

    <div class="col-12 col-md-4">
      <div class="ap-card h-100">
        <div class="ap-card-header">
          <span class="fw-bold font-display text-ink">
            <i class="fa-solid fa-bullhorn text-danger me-2"></i>Pengumuman Terbaru
          </span>
          <span class="ap-badge ap-badge-danger tabular-nums">{appState.pengumuman.length}</span>
        </div>
        <div class="p-3 d-flex flex-column gap-2">
          {#each appState.pengumuman as pg (pg.id_pengumuman)}
            <div class="ap-well p-3">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <span class="ap-badge ap-badge-danger" style="font-size: 0.66rem;">{pg.tipe}</span>
                <small class="text-ink-muted tabular-nums" style="font-size: 0.7rem;">{pg.tanggal}</small>
              </div>
              <div class="fw-semibold small text-ink mb-1">{pg.judul}</div>
              <p class="text-ink-secondary mb-0" style="font-size: 0.78rem;">{pg.isi_pengumuman}</p>
            </div>
          {:else}
            <div class="text-center py-4 text-ink-muted small">Belum ada pengumuman terbaru.</div>
          {/each}
        </div>
      </div>
    </div>

    <div class="col-12 col-md-4">
      <div class="cta-gradient-card p-4 h-100 d-flex flex-column justify-content-between shadow-sm">
        <div class="position-relative">
          <span
            class="d-inline-flex align-items-center justify-content-center rounded-3 mb-3"
            style="width: 44px; height: 44px; background: rgba(255,255,255,0.18);"
          >
            <i class="fa-solid fa-comments fa-lg"></i>
          </span>
          <h5 class="fw-bold font-display text-white mb-2">Ayo Berpartisipasi!</h5>
          <p class="small opacity-75 mb-4">
            Sampaikan ide, kritik, laporan fasilitas, maupun saran Anda demi lingkungan {appState.settings.rt_name} yang lebih nyaman.
          </p>
        </div>
        <button
          type="button"
          class="btn bg-white text-dark fw-bold w-100 py-2 rounded-3 shadow-sm position-relative"
          onclick={() => (activePublicModal = 'aduan')}
        >
          Sampaikan Sekarang <i class="fa-solid fa-arrow-right ms-1 text-accent"></i>
        </button>
      </div>
    </div>
  </section>

  <!-- Transparansi Keuangan & Inventaris Aset -->
  <section id="section-transparansi" class="mb-5">
    <div class="text-center mb-4">
      <span class="ap-badge ap-badge-accent mb-2">
        {showCardArusKas ? 'Transparansi Publik' : 'Inventaris Publik'}
      </span>
      <h3 class="fw-bold font-display text-ink mb-1">
        {showCardArusKas ? 'Keuangan & Inventaris Aset RT/RW' : 'Inventaris Aset RT/RW'}
      </h3>
      <p class="text-ink-secondary small mb-0">
        {showCardArusKas
          ? 'Laporan keterbukaan dana kas dan status perlengkapan warga secara langsung.'
          : 'Informasi ketersediaan dan status perlengkapan warga secara langsung.'}
      </p>
    </div>

    <div class="row g-4">
      {#if showCardArusKas}
        <div class="col-12 col-lg-6">
          <div class="ap-card p-4 h-100">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h6 class="fw-bold font-display text-ink mb-0">
                <i class="fa-solid fa-coins text-accent me-2"></i>Arus Keuangan Kas RT
              </h6>
              <span class="ap-badge ap-badge-success">Terverifikasi</span>
            </div>

            <div class="ap-well p-4 text-center mb-3" style="border-left: 4px solid var(--accent);">
              <span class="text-ink-muted small fw-semibold d-block mb-1">Total Saldo Kas RT/RW</span>
              <span class="fw-bold font-display text-accent fs-1 landing-saldo-amount tabular-nums">{formatPrivateRupiah(totalSaldoRaw, vis.sisa_saldo_kas)}</span>
            </div>

            <div class="row g-3 mb-3">
              <div class="col-12 col-sm-6">
                <div class="ap-well p-3">
                  <small class="text-ink-muted d-block">Total Pemasukan</small>
                  <span class="fw-bold font-display text-success fs-5 tabular-nums">{formatPrivateRupiah(totalPemasukanRaw, vis.pemasukan_iuran)}</span>
                </div>
              </div>
              <div class="col-12 col-sm-6">
                <div class="ap-well p-3">
                  <small class="text-ink-muted d-block">Total Pengeluaran</small>
                  <span class="fw-bold font-display text-danger fs-5 tabular-nums">{formatPrivateRupiah(totalPengeluaranRaw, vis.kas_keluar)}</span>
                </div>
              </div>
            </div>

            <!-- SVG Cashflow Summary Bar -->
            <div class="mb-3">
              <div class="d-flex justify-content-between small text-ink-muted mb-1 tabular-nums">
                <span>Rasio Masuk ({rasioMasuk}%)</span>
                <span>Keluar ({100 - rasioMasuk}%)</span>
              </div>
              <svg viewBox="0 0 400 10" class="w-100 rounded-pill overflow-hidden" style="height: 10px;" role="img" aria-label="Rasio Pemasukan dan Pengeluaran">
                <rect x="0" y="0" width="400" height="10" fill="var(--rose-soft)" />
                <rect x="0" y="0" width={Math.round((rasioMasuk / 100) * 400)} height="10" fill="var(--emerald)" />
              </svg>
            </div>

            <div class="small fw-semibold text-ink mb-2">Pengeluaran Terakhir:</div>
            {#each appState.kasKeluar.slice(0, 3) as k (k.id_keluar)}
              <div class="d-flex justify-content-between align-items-center py-2 border-bottom small" style="border-color: var(--border-subtle) !important;">
                <div class="min-w-0 pe-2">
                  <div class="text-ink fw-medium text-truncate">{k.keperluan}</div>
                  <small class="text-ink-muted tabular-nums" style="font-size: 0.72rem;">{k.tanggal_keluar} • {k.kategori}</small>
                </div>
                <span class="text-danger fw-bold tabular-nums text-nowrap">
                  {vis.kas_keluar ? `-${formatPrivateRupiah(k.jumlah, true)}` : formatPrivateRupiah(k.jumlah, false)}
                </span>
              </div>
            {:else}
              <div class="text-ink-muted small">Belum ada catatan pengeluaran.</div>
            {/each}
          </div>
        </div>
      {/if}

      <div class={showCardArusKas ? 'col-12 col-lg-6' : 'col-12'}>
        <div class="ap-card h-100 overflow-hidden d-flex flex-column">
          <div class="ap-card-header">
            <h6 class="fw-bold font-display text-ink mb-0">
              <i class="fa-solid fa-boxes-stacked text-accent me-2"></i>Inventaris Aset RT/RW
            </h6>
            <span class="ap-badge ap-badge-neutral tabular-nums">{appState.aset.length} Item</span>
          </div>
          <div class="d-md-none px-3 py-2 small text-ink-muted border-bottom" style="border-color: var(--border-subtle) !important; font-size: 0.72rem;">
            <i class="fa-solid fa-arrows-left-right me-1"></i>Geser tabel ke samping untuk melihat detail
          </div>
          <div class="table-responsive flex-grow-1">
            <table class="table ap-table">
              <thead>
                <tr>
                  <th>Nama Barang</th>
                  <th>Ketersediaan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {#each appState.aset as a (a.id_aset)}
                  {@const pct = a.jumlah_total > 0 ? Math.round((a.jumlah_tersedia / a.jumlah_total) * 100) : 0}
                  <tr>
                    <td>
                      <div class="fw-semibold text-ink">{a.nama_barang}</div>
                      <small class="text-ink-muted" style="font-size: 0.74rem;">{a.keterangan_lokasi}</small>
                    </td>
                    <td style="min-width: 140px;">
                      <div class="d-flex justify-content-between small tabular-nums mb-1">
                        <span class="fw-semibold text-ink">{a.jumlah_tersedia}/{a.jumlah_total}</span>
                        <span class="text-ink-muted">{pct}%</span>
                      </div>
                      <div class="progress rounded-pill" style="height: 6px; background: var(--bg-well);">
                        <div
                          class="progress-bar rounded-pill"
                          style="width: {pct}%; background: {a.jumlah_tersedia > 0 ? 'var(--emerald)' : 'var(--amber)'};"
                        ></div>
                      </div>
                    </td>
                    <td>
                      <span class="ap-badge {a.jumlah_tersedia > 0 ? 'ap-badge-success' : 'ap-badge-warning'}">
                        {a.jumlah_tersedia > 0 ? 'TERSEDIA' : 'DIPINJAM'}
                      </span>
                    </td>
                  </tr>
                {:else}
                  <tr>
                    <td colspan="3" class="text-center py-4 text-ink-muted small">Belum ada data inventaris aset.</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Direktori UMKM Warga -->
  <section id="section-umkm" class="mb-4">
    <div class="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
      <div>
        <h4 class="fw-bold font-display text-ink mb-1">
          <i class="fa-solid fa-store text-accent me-2"></i>Direktori UMKM Warga
        </h4>
        <small class="text-ink-secondary">Dukung usaha produktif tetangga di lingkungan {appState.settings.rt_name}</small>
      </div>
      <div class="input-icon-wrap ap-search-umkm">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input
          type="text"
          class="form-control"
          placeholder="Cari usaha, kategori, pemilik..."
          bind:value={searchUmkm}
        />
      </div>
    </div>

    <div class="row g-3">
      {#each filteredUmkm as u (u.id_umkm)}
        <div class="col-12 col-md-6 col-lg-4">
          <div class="ap-card ap-card-hover p-4 h-100 d-flex flex-column">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <span class="ap-badge ap-badge-accent">{u.kategori_usaha}</span>
              <span class="ap-badge ap-badge-neutral">{u.alamat_lokasi}</span>
            </div>
            <h6 class="fw-bold font-display text-ink mb-1">{u.nama_usaha}</h6>
            <p class="text-ink-secondary small mb-3 flex-grow-1">{u.deskripsi}</p>
            <div class="pt-2 border-top d-flex align-items-center justify-content-between small text-ink-muted" style="border-color: var(--border-subtle) !important;">
              <span><i class="fa-regular fa-user me-1"></i>{u.nama_pemilik}</span>
              {#if u.no_hp}
                <span class="tabular-nums"><i class="fa-brands fa-whatsapp text-success me-1"></i>{u.no_hp}</span>
              {/if}
            </div>
          </div>
        </div>
      {:else}
        <div class="col-12">
          <div class="ap-card p-5 text-center text-ink-muted small">
            Tidak ditemukan UMKM yang sesuai dengan pencarian "{searchUmkm}".
          </div>
        </div>
      {/each}
    </div>
  </section>
</div>

<footer class="py-4 text-center text-ink-muted small border-top" style="background: var(--bg-surface); border-color: var(--border) !important;">
  &copy; 2026 Portal <strong class="text-ink">{appState.settings.rt_name}</strong> Digital. Dibangun dengan Svelte 5.
</footer>

<!-- Glass-Backdrop Modal: Permohonan Surat -->
{#if activePublicModal === 'surat'}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) activePublicModal = null;
    }}
  >
    <div class="ap-modal-card" role="dialog" aria-modal="true" aria-label="Permohonan Surat Pengantar">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon accent" style="width: 36px; height: 36px;">
            <i class="fa-solid fa-file-signature"></i>
          </span>
          <div>
            <h5 class="fw-bold font-display mb-0">Permohonan Surat Pengantar</h5>
            <small class="text-ink-muted">Pengajuan online ke pengurus {appState.settings.rt_name}</small>
          </div>
        </div>
        <button type="button" class="btn-icon-sm" aria-label="Tutup" onclick={() => (activePublicModal = null)}>
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <form onsubmit={submitSurat}>
        <div class="ap-modal-body">
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="suratNama">Nama Lengkap</label>
            <input id="suratNama" type="text" class="form-control" bind:value={suratForm.nama_pemohon} required />
          </div>
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="suratNik">NIK / No. Rumah</label>
            <input
              id="suratNik"
              type="text"
              class="form-control"
              bind:value={suratForm.nik_no_rumah}
              placeholder="Contoh: 3271... / A-01"
              required
            />
          </div>
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="suratWa">No. WhatsApp</label>
            <input id="suratWa" type="text" class="form-control" bind:value={suratForm.no_wa} required />
          </div>
          <div class="mb-1">
            <label class="form-label small fw-semibold" for="suratJenis">Keperluan Surat</label>
            <select id="suratJenis" class="form-select" bind:value={suratForm.jenis_layanan}>
              {#each appState.settings.kategori_surat as k}
                <option value={k}>{k}</option>
              {/each}
            </select>
          </div>
        </div>
        <div class="ap-modal-footer">
          <button type="button" class="btn btn-surface" disabled={submittingSurat} onclick={() => (activePublicModal = null)}>
            Batal
          </button>
          <button type="submit" class="btn btn-primary px-4" disabled={submittingSurat}>
            {#if submittingSurat}
              <i class="fa-solid fa-spinner fa-spin me-1"></i> Mengirim...
            {:else}
              Kirim Permohonan
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- Glass-Backdrop Modal: Pengaduan & Saran -->
{#if activePublicModal === 'aduan'}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) activePublicModal = null;
    }}
  >
    <div class="ap-modal-card" role="dialog" aria-modal="true" aria-label="Pengaduan dan Saran Warga">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon rose" style="width: 36px; height: 36px;">
            <i class="fa-solid fa-bullhorn"></i>
          </span>
          <div>
            <h5 class="fw-bold font-display mb-0">Pengaduan & Saran Warga</h5>
            <small class="text-ink-muted">Laporan Anda langsung masuk ke panel pengurus</small>
          </div>
        </div>
        <button type="button" class="btn-icon-sm" aria-label="Tutup" onclick={() => (activePublicModal = null)}>
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <form onsubmit={submitAduan}>
        <div class="ap-modal-body">
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="aduanNama">Nama Pengadu</label>
            <input id="aduanNama" type="text" class="form-control" bind:value={aduanForm.nama_pengadu} required />
          </div>
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="aduanWa">No. WhatsApp</label>
            <input id="aduanWa" type="text" class="form-control" bind:value={aduanForm.no_wa} required />
          </div>
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="aduanLokasi">Lokasi Kejadian</label>
            <input id="aduanLokasi" type="text" class="form-control" bind:value={aduanForm.lokasi_kejadian} required />
          </div>
          <div class="mb-1">
            <label class="form-label small fw-semibold" for="aduanDetail">Detail Pengaduan / Saran</label>
            <textarea id="aduanDetail" class="form-control" rows="3" bind:value={aduanForm.detail_pengaduan} required></textarea>
          </div>
        </div>
        <div class="ap-modal-footer">
          <button type="button" class="btn btn-surface" disabled={submittingAduan} onclick={() => (activePublicModal = null)}>
            Batal
          </button>
          <button type="submit" class="btn btn-danger px-4 fw-semibold" disabled={submittingAduan}>
            {#if submittingAduan}
              <i class="fa-solid fa-spinner fa-spin me-1"></i> Mengirim...
            {:else}
              Kirim Pengaduan
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}
