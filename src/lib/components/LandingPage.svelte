<script>
  import { appState, saveState, formatRupiah } from '../store.svelte.js';

  let searchUmkm = $state('');
  let activePublicModal = $state(null); // 'surat' | 'aduan' | null

  // Form Surat
  let suratForm = $state({ nama_pemohon: '', nik_no_rumah: '', no_wa: '', jenis_layanan: 'Pembuatan KTP' });
  // Form Aduan
  let aduanForm = $state({ nama_pengadu: '', no_wa: '', jenis_layanan: 'Laporan Kebersihan', lokasi_kejadian: '', detail_pengaduan: '' });

  let wargaAktif = $derived(appState.warga.filter((w) => w.status_warga === 'Aktif'));
  let totalLaki = $derived(wargaAktif.filter((w) => w.jenis_kelamin === 'Laki-laki').length);
  let totalPerempuan = $derived(wargaAktif.filter((w) => w.jenis_kelamin === 'Perempuan').length);
  let totalKK = $derived(wargaAktif.filter((w) => w.posisi_keluarga === 'Kepala Keluarga').length);

  let totalPemasukan = $derived(appState.iuran.reduce((sum, i) => sum + Number(i.jumlah || 0), 0));
  let totalPengeluaran = $derived(appState.kasKeluar.reduce((sum, k) => sum + Number(k.jumlah || 0), 0));
  let totalSaldo = $derived(totalPemasukan - totalPengeluaran);

  let filteredUmkm = $derived(
    appState.umkm.filter(
      (u) =>
        u.status === 'Aktif' &&
        (u.nama_usaha.toLowerCase().includes(searchUmkm.toLowerCase()) ||
          u.nama_pemilik.toLowerCase().includes(searchUmkm.toLowerCase()))
    )
  );

  function submitSurat(e) {
    e.preventDefault();
    appState.permohonanSurat.unshift({
      id_tiket: 'SRT-' + String(appState.permohonanSurat.length + 1).padStart(3, '0'),
      tanggal: new Date().toISOString().slice(0, 10),
      ...suratForm,
      no_surat: '',
      status: 'Pending'
    });
    saveState();
    suratForm = { nama_pemohon: '', nik_no_rumah: '', no_wa: '', jenis_layanan: 'Pembuatan KTP' };
    activePublicModal = null;
    alert('Permohonan surat berhasil dikirim!');
  }

  function submitAduan(e) {
    e.preventDefault();
    appState.pengaduanSaran.unshift({
      id_tiket: 'ADN-' + String(appState.pengaduanSaran.length + 1).padStart(3, '0'),
      tanggal: new Date().toISOString().slice(0, 10),
      ...aduanForm,
      status: 'Pending'
    });
    saveState();
    aduanForm = { nama_pengadu: '', no_wa: '', jenis_layanan: 'Laporan Kebersihan', lokasi_kejadian: '', detail_pengaduan: '' };
    activePublicModal = null;
    alert('Pengaduan/saran berhasil dikirim!');
  }
</script>

<nav class="navbar navbar-expand-lg landing-navbar sticky-top">
  <div class="container py-1">
    <button
      class="navbar-brand btn btn-link text-decoration-none d-flex align-items-center gap-2 p-0"
      ondblclick={() => (appState.showLoginModal = true)}
      title="Klik 2x untuk Login Pengurus"
    >
      <span class="p-2 bg-primary rounded-3 text-white d-flex align-items-center justify-content-center" style="width:38px; height:38px;">
        <i class="fa-solid fa-hotel"></i>
      </span>
      <div class="text-start">
        <div class="fw-bold text-dark lh-1">{appState.settings.rt_name}</div>
        <small class="text-muted text-uppercase" style="font-size:0.6rem;">{appState.settings.rt_sub}</small>
      </div>
    </button>

    <div class="d-flex align-items-center gap-2">
      <a href="#section-transparansi" class="btn btn-light btn-sm d-none d-md-inline-block">Transparansi Kas</a>
      <a href="#section-umkm" class="btn btn-light btn-sm d-none d-md-inline-block">UMKM Warga</a>
      <button class="btn btn-primary btn-sm rounded-3 px-3" onclick={() => (appState.showLoginModal = true)}>
        <i class="fa-solid fa-lock me-1"></i> Login Pengurus
      </button>
    </div>
  </div>
</nav>

<div class="container py-5">
  <!-- Hero & Stats -->
  <div class="row g-4 align-items-stretch mb-5">
    <div class="col-12 col-lg-7 d-flex flex-column justify-content-center">
      <h1 class="hero-title mb-3">
        Bersama Warga,<br /><span>Membangun Lingkungan</span><br />yang Nyaman dan Harmonis
      </h1>
      <p class="text-muted fs-6 mb-4" style="max-width: 520px;">{appState.settings.hero_subtitle}</p>
      <div class="d-flex flex-wrap gap-2">
        <a href="#section-transparansi" class="btn btn-primary px-4 py-2 rounded-3">
          <i class="fa-solid fa-wallet me-1"></i> Lihat Transparansi Kas
        </a>
        <button class="btn btn-outline-primary px-4 py-2 rounded-3" onclick={() => (activePublicModal = 'surat')}>
          <i class="fa-solid fa-file-signature me-1"></i> Ajukan Surat
        </button>
      </div>
    </div>

    <div class="col-12 col-lg-5">
      <div class="landing-card p-4 h-100 mb-0 d-flex flex-column justify-content-between">
        <div>
          <div class="fw-bold text-dark mb-3"><i class="fa-solid fa-users text-primary me-2"></i>Total Keanggotaan Warga</div>
          <div class="row g-3 text-center">
            <div class="col-6 col-sm-3 border-end">
              <small class="text-muted d-block">Total</small>
              <span class="fw-bold fs-4">{wargaAktif.length}</span>
            </div>
            <div class="col-6 col-sm-3 border-end">
              <small class="text-muted d-block">Laki-laki</small>
              <span class="fw-bold text-primary fs-4">{totalLaki}</span>
            </div>
            <div class="col-6 col-sm-3 border-end">
              <small class="text-muted d-block">Perempuan</small>
              <span class="fw-bold text-danger fs-4">{totalPerempuan}</span>
            </div>
            <div class="col-6 col-sm-3">
              <small class="text-muted d-block">KK</small>
              <span class="fw-bold text-success fs-4">{totalKK}</span>
            </div>
          </div>
        </div>

        <div>
          <hr class="my-3 opacity-25" />
          <div class="fw-semibold text-dark mb-2 small"><i class="fa-solid fa-bolt text-warning me-1"></i>Layanan Cepat</div>
          <div class="row g-2">
            <div class="col-6">
              <button class="service-grid-btn w-100" onclick={() => (activePublicModal = 'surat')}>
                <i class="fa-solid fa-file-invoice fa-lg text-primary d-block mb-1"></i>
                <span class="small fw-medium">Ajukan Surat</span>
              </button>
            </div>
            <div class="col-6">
              <button class="service-grid-btn w-100" onclick={() => (activePublicModal = 'aduan')}>
                <i class="fa-solid fa-headset fa-lg text-success d-block mb-1"></i>
                <span class="small fw-medium">Pengaduan</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Agenda, Pengumuman, CTA -->
  <div class="row g-4 mb-5">
    <div class="col-12 col-md-4">
      <div class="landing-card h-100 mb-0">
        <div class="landing-card-header">
          <span class="fw-bold"><i class="fa-solid fa-calendar-day text-primary me-2"></i>Jadwal Kegiatan</span>
        </div>
        <div class="p-3">
          {#each appState.agenda as ag}
            <div class="p-2 border-bottom">
              <div class="fw-semibold small">{ag.judul_kegiatan}</div>
              <div class="text-muted" style="font-size:0.75rem;">{ag.tanggal_jam} • {ag.lokasi}</div>
            </div>
          {/each}
        </div>
      </div>
    </div>

    <div class="col-12 col-md-4">
      <div class="landing-card h-100 mb-0">
        <div class="landing-card-header">
          <span class="fw-bold"><i class="fa-solid fa-bullhorn text-danger me-2"></i>Pengumuman Terbaru</span>
        </div>
        <div class="p-3">
          {#each appState.pengumuman as pg}
            <div class="p-2 border-bottom">
              <span class="badge bg-danger-subtle text-danger mb-1">{pg.tipe}</span>
              <div class="fw-semibold small">{pg.judul}</div>
              <p class="text-muted mb-0" style="font-size:0.78rem;">{pg.isi_pengumuman}</p>
            </div>
          {/each}
        </div>
      </div>
    </div>

    <div class="col-12 col-md-4">
      <div class="cta-banner p-4 h-100 d-flex flex-column justify-content-between">
        <div>
          <h5 class="fw-bold text-white mb-2">Ayo Berpartisipasi!</h5>
          <p class="small text-white-50 mb-4">Sampaikan ide, kritik, dan saran Anda untuk kemajuan lingkungan RT/RW kita bersama.</p>
        </div>
        <button class="btn btn-light text-primary fw-bold w-100" onclick={() => (activePublicModal = 'aduan')}>
          Sampaikan Sekarang
        </button>
      </div>
    </div>
  </div>

  <!-- Transparansi Keuangan & Aset -->
  <div id="section-transparansi" class="mb-5">
    <div class="text-center mb-4">
      <h3 class="fw-bold">Transparansi Keuangan & Aset RT/RW</h3>
      <p class="text-muted small">Laporan keterbukaan dana kas dan inventaris perlengkapan warga.</p>
    </div>

    <div class="row g-4">
      <div class="col-12 col-lg-6">
        <div class="landing-card p-4 h-100 mb-0">
          <div class="fw-bold mb-3">💰 Arus Keuangan Kas RT</div>
          <div class="bg-light rounded-4 p-4 text-center mb-3 border-start border-4 border-primary">
            <span class="text-muted small fw-bold d-block">Total Saldo Kas RT/RW</span>
            <span class="fw-extrabold text-primary fs-1">{formatRupiah(totalSaldo)}</span>
          </div>
          <div class="row g-3 mb-3">
            <div class="col-6">
              <div class="border rounded-4 p-3">
                <small class="text-muted d-block">Total Pemasukan</small>
                <span class="fw-bold text-success fs-5">{formatRupiah(totalPemasukan)}</span>
              </div>
            </div>
            <div class="col-6">
              <div class="border rounded-4 p-3">
                <small class="text-muted d-block">Total Pengeluaran</small>
                <span class="fw-bold text-danger fs-5">{formatRupiah(totalPengeluaran)}</span>
              </div>
            </div>
          </div>
          <div class="small fw-semibold mb-2">Pengeluaran Terakhir:</div>
          {#each appState.kasKeluar.slice(0, 3) as k}
            <div class="d-flex justify-content-between border-bottom py-1 small">
              <span>{k.keperluan}</span>
              <span class="text-danger fw-semibold">-{formatRupiah(k.jumlah)}</span>
            </div>
          {/each}
        </div>
      </div>

      <div class="col-12 col-lg-6">
        <div class="landing-card p-4 h-100 mb-0">
          <div class="fw-bold mb-3">📦 Inventaris Aset RT/RW</div>
          <div class="table-responsive">
            <table class="table table-sm align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>Nama Barang</th>
                  <th>Total</th>
                  <th>Tersedia</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {#each appState.aset as a}
                  <tr>
                    <td class="fw-medium">{a.nama_barang}</td>
                    <td>{a.jumlah_total}</td>
                    <td>{a.jumlah_tersedia}</td>
                    <td>
                      <span class="badge {a.jumlah_tersedia > 0 ? 'bg-success-subtle text-success' : 'bg-warning-subtle text-warning'}">
                        {a.jumlah_tersedia > 0 ? 'TERSEDIA' : 'DIPINJAM'}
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
  </div>

  <!-- UMKM Warga -->
  <div id="section-umkm" class="mb-4">
    <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
      <h4 class="fw-bold mb-0"><i class="fa-solid fa-store text-primary me-2"></i>Direktori UMKM Warga</h4>
      <input type="text" class="form-control form-control-sm" style="max-width: 260px;" placeholder="Cari usaha warga..." bind:value={searchUmkm} />
    </div>
    <div class="row g-3">
      {#each filteredUmkm as u}
        <div class="col-12 col-md-6 col-lg-4">
          <div class="card border-0 shadow-sm rounded-4 h-100 p-3">
            <span class="badge bg-primary-subtle text-primary align-self-start mb-2">{u.kategori_usaha}</span>
            <h6 class="fw-bold mb-1">{u.nama_usaha}</h6>
            <p class="text-muted small mb-2">{u.deskripsi}</p>
            <div class="mt-auto small text-secondary">
              <i class="fa-solid fa-user me-1"></i> {u.nama_pemilik} • {u.alamat_lokasi}
            </div>
          </div>
        </div>
      {/each}
    </div>
  </div>
</div>

<footer class="bg-white border-top py-4 text-center text-muted small">
  &copy; 2026 Portal {appState.settings.rt_name} Digital. Dibangun dengan Svelte 5.
</footer>

<!-- Modal Public Surat -->
{#if activePublicModal === 'surat'}
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content border-0 shadow-lg">
        <div class="modal-header bg-primary text-white">
          <h5 class="modal-title fw-bold">Permohonan Surat Pengantar</h5>
          <button type="button" class="btn-close btn-close-white" onclick={() => (activePublicModal = null)}></button>
        </div>
        <form onsubmit={submitSurat}>
          <div class="modal-body">
            <div class="mb-2">
              <label class="form-label small fw-semibold">Nama Lengkap</label>
              <input type="text" class="form-control" bind:value={suratForm.nama_pemohon} required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">NIK / No. Rumah</label>
              <input type="text" class="form-control" bind:value={suratForm.nik_no_rumah} placeholder="Contoh: 3271... / A-01" required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">No. WhatsApp</label>
              <input type="text" class="form-control" bind:value={suratForm.no_wa} required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">Keperluan Surat</label>
              <select class="form-select" bind:value={suratForm.jenis_layanan}>
                {#each appState.settings.kategori_surat as k}
                  <option value={k}>{k}</option>
                {/each}
              </select>
            </div>
          </div>
          <div class="modal-footer bg-light">
            <button type="button" class="btn btn-secondary" onclick={() => (activePublicModal = null)}>Batal</button>
            <button type="submit" class="btn btn-primary">Kirim Permohonan</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

<!-- Modal Public Aduan -->
{#if activePublicModal === 'aduan'}
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content border-0 shadow-lg">
        <div class="modal-header bg-danger text-white">
          <h5 class="modal-title fw-bold">Pengaduan & Saran Warga</h5>
          <button type="button" class="btn-close btn-close-white" onclick={() => (activePublicModal = null)}></button>
        </div>
        <form onsubmit={submitAduan}>
          <div class="modal-body">
            <div class="mb-2">
              <label class="form-label small fw-semibold">Nama Pengadu</label>
              <input type="text" class="form-control" bind:value={aduanForm.nama_pengadu} required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">No. WhatsApp</label>
              <input type="text" class="form-control" bind:value={aduanForm.no_wa} required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">Lokasi Kejadian</label>
              <input type="text" class="form-control" bind:value={aduanForm.lokasi_kejadian} required />
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold">Detail Pengaduan / Saran</label>
              <textarea class="form-control" rows="3" bind:value={aduanForm.detail_pengaduan} required></textarea>
            </div>
          </div>
          <div class="modal-footer bg-light">
            <button type="button" class="btn btn-secondary" onclick={() => (activePublicModal = null)}>Batal</button>
            <button type="submit" class="btn btn-danger">Kirim</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}
