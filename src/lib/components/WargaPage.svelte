<script>
  import {
    createWarga,
    deleteWarga,
    gantiPenghuniProperti,
    getRiwayatProperti,
    kosongkanProperti,
    updateWarga,
    updateWargaStatus
  } from '../api.js';
  import {
    appState,
    getKategoriIuran,
    getKategoriIuranBadgeClass,
    JENIS_HUBUNGAN_OPTIONS,
    KATEGORI_IURAN_OPTIONS,
    maskNIK,
    refreshAdminData,
    requestConfirm,
    showToast,
    STATUS_HUNIAN_META
  } from '../store.svelte.js';

  const PRIMARY_TABS = [
    { key: 'SEMUA', label: 'Semua' },
    { key: 'DIHUNI_PEMILIK', label: 'Milik Sendiri' },
    { key: 'DISEWAKAN', label: 'Sewa/Kontrak' },
    { key: 'KOSONG', label: 'Kosong' },
    { key: 'FASUM', label: 'Fasum' },
    { key: 'ARSIP', label: 'Arsip Pindah' }
  ];

  const kategoriFilterTabs = ['Semua', ...KATEGORI_IURAN_OPTIONS.map((opt) => opt.value)];

  let activeTab = $state('SEMUA');
  let currentKategori = $state('Semua');
  let arsipStatusFilter = $state('Semua');
  let search = $state('');
  let busyId = $state(null);

  // Modal 1: Tambah / Edit Data Warga
  let showWargaModal = $state(false);
  let savingWarga = $state(false);
  let wargaForm = $state(createEmptyWargaForm());

  // Modal 2: Ganti Penghuni / Isi Penghuni
  let showGantiModal = $state(false);
  let savingGanti = $state(false);
  let gantiMode = $state('ganti'); // 'ganti' | 'isi'
  let gantiTarget = $state(null);
  let gantiForm = $state(createEmptyGantiForm());

  // Modal 3: Kosongkan Rumah
  let showKosongkanModal = $state(false);
  let savingKosongkan = $state(false);
  let kosongkanTarget = $state(null);
  let kosongkanForm = $state({ tanggal_keluar: getTodayIso(), alasan: '' });

  // Modal 4: Riwayat Penghuni
  let showRiwayatModal = $state(false);
  let loadingRiwayat = $state(false);
  let riwayatError = $state('');
  let riwayatTarget = $state(null);
  let riwayatData = $state({ properti: null, riwayat: [] });

  function getTodayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function cleanOptional(val) {
    const trimmed = String(val ?? '').trim();
    return trimmed === '-' || trimmed === '--' ? '' : trimmed;
  }

  function toNonNegInt(val) {
    const num = Number.parseInt(String(val ?? '0'), 10);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  function formatTanggal(val) {
    if (!val) return '-';
    const parts = String(val).slice(0, 10).split('-');
    if (parts.length !== 3) return String(val);
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(dt.getTime())) return String(val);
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(dt);
  }

  function isFasum(p) {
    return p?.jenis_properti === 'FASUM' || p?.status_hunian === 'FASUM';
  }

  function isOccupied(p) {
    if (!p || isFasum(p) || p.status_hunian === 'KOSONG') return false;
    return Boolean(p.warga_id || p.penghuni_properti_id || cleanOptional(p.nama_kepala_keluarga));
  }

  function getStatusHunianMeta(status) {
    return (
      STATUS_HUNIAN_META[status] || {
        label: status || 'Tidak Diketahui',
        shortLabel: status || '-',
        badgeClass: 'ap-badge-neutral',
        icon: 'fa-house'
      }
    );
  }

  function getHubunganLabel(jenis) {
    if (jenis === 'PEMILIK') return 'Pemilik';
    if (jenis === 'PENYEWA') return 'Penyewa';
    if (jenis === 'MENUMPANG') return 'Menumpang';
    return jenis || '-';
  }

  function getHubunganBadgeClass(jenis) {
    if (jenis === 'PEMILIK') return 'ap-badge-success';
    if (jenis === 'PENYEWA') return 'ap-badge-info';
    if (jenis === 'MENUMPANG') return 'ap-badge-warning';
    return 'ap-badge-neutral';
  }

  function getStatusWargaBadgeClass(status) {
    if (status === 'Aktif') return 'ap-badge-success';
    if (status === 'Pindah') return 'ap-badge-warning';
    if (status === 'Meninggal') return 'ap-badge-danger';
    return 'ap-badge-neutral';
  }

  function createEmptyWargaForm() {
    return {
      id: '',
      id_warga: '',
      no_kk: '',
      nik: '',
      nama: '',
      no_rumah: '',
      jenis_kelamin: 'Laki-laki',
      agama: 'Islam',
      tanggal_lahir: '',
      status_tinggal: 'Tetap',
      status_pernikahan: '',
      posisi_keluarga: 'Kepala Keluarga',
      no_hp: '',
      status_warga: 'Aktif',
      kategori_iuran: 'Aktif',
      keterangan_iuran: '',
      pria: 0,
      wanita: 0,
      anak_l: 0,
      anak_p: 0,
      catatan_kependudukan: ''
    };
  }

  function createEmptyGantiForm(defaultHubungan = 'PENYEWA') {
    const opt = JENIS_HUBUNGAN_OPTIONS.find((o) => o.value === defaultHubungan) || JENIS_HUBUNGAN_OPTIONS[1];
    return {
      tanggal_masuk: getTodayIso(),
      jenis_hubungan: opt.value,
      nama: '',
      jenis_kelamin: 'Laki-laki',
      no_hp: '',
      no_kk: '',
      nik: '',
      status_tinggal: opt.defaultStatusTinggal,
      kategori_iuran: 'Aktif',
      keterangan_iuran: '',
      pria: 1,
      wanita: 0,
      anak_l: 0,
      anak_p: 0,
      catatan_kependudukan: ''
    };
  }

  // Demographic Summary (server-provided with client-side fallback from appState.properti)
  let demografi = $derived.by(() => {
    if (appState.ringkasan_demografi) {
      return appState.ringkasan_demografi;
    }
    const list = Array.isArray(appState.properti) ? appState.properti : [];
    const summary = {
      total_properti: list.length,
      total_rumah: 0,
      total_fasum: 0,
      kk_aktif: 0,
      dihuni_pemilik: 0,
      disewakan: 0,
      kosong: 0,
      total_jiwa: 0,
      total_pria: 0,
      total_wanita: 0,
      total_anak_l: 0,
      total_anak_p: 0
    };
    for (const p of list) {
      if (isFasum(p)) {
        summary.total_fasum += 1;
        continue;
      }
      summary.total_rumah += 1;
      if (p.status_hunian === 'DIHUNI_PEMILIK') summary.dihuni_pemilik += 1;
      else if (p.status_hunian === 'DISEWAKAN') summary.disewakan += 1;
      else if (p.status_hunian === 'KOSONG') summary.kosong += 1;

      if (isOccupied(p)) {
        summary.kk_aktif += 1;
        const pria = toNonNegInt(p.pria);
        const wanita = toNonNegInt(p.wanita);
        const anakL = toNonNegInt(p.anak_l);
        const anakP = toNonNegInt(p.anak_p);
        const jiwa = Number(p.jumlah_jiwa ?? pria + wanita + anakL + anakP) || 0;
        summary.total_pria += pria;
        summary.total_wanita += wanita;
        summary.total_anak_l += anakL;
        summary.total_anak_p += anakP;
        summary.total_jiwa += jiwa;
      }
    }
    return summary;
  });

  let hunianPersen = $derived(
    demografi.total_rumah > 0 ? Math.round((demografi.kk_aktif / demografi.total_rumah) * 100) : 0
  );

  // Archived warga (Pindah + Meninggal)
  let archivedWargaAll = $derived(
    appState.warga.filter((w) => {
      const st = w.status_warga || 'Aktif';
      return st === 'Pindah' || st === 'Meninggal';
    })
  );

  let arsipCounts = $derived.by(() => {
    let pindah = 0;
    let meninggal = 0;
    for (const w of archivedWargaAll) {
      if (w.status_warga === 'Meninggal') meninggal += 1;
      else pindah += 1;
    }
    return { Semua: archivedWargaAll.length, Pindah: pindah, Meninggal: meninggal };
  });

  let filteredArchivedWarga = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return archivedWargaAll.filter((w) => {
      const matchStatus = arsipStatusFilter === 'Semua' || (w.status_warga || 'Pindah') === arsipStatusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return (
        String(w.nama || '').toLowerCase().includes(q) ||
        String(w.nik || '').toLowerCase().includes(q) ||
        String(w.id_warga || '').toLowerCase().includes(q) ||
        String(w.no_rumah || '').toLowerCase().includes(q) ||
        String(w.no_hp || '').toLowerCase().includes(q) ||
        String(w.keterangan_iuran || '').toLowerCase().includes(q) ||
        String(w.catatan_kependudukan || '').toLowerCase().includes(q)
      );
    });
  });

  // Tab counts
  let tabCounts = $derived.by(() => {
    const counts = {
      SEMUA: appState.properti.length,
      DIHUNI_PEMILIK: 0,
      DISEWAKAN: 0,
      KOSONG: 0,
      FASUM: 0,
      ARSIP: archivedWargaAll.length
    };
    for (const p of appState.properti) {
      if (isFasum(p)) counts.FASUM += 1;
      else if (p.status_hunian in counts) counts[p.status_hunian] += 1;
    }
    return counts;
  });

  // Properties filtered by primary status tab
  let propertiInTab = $derived.by(() => {
    if (activeTab === 'ARSIP') return [];
    if (activeTab === 'SEMUA') return appState.properti;
    if (activeTab === 'FASUM') return appState.properti.filter((p) => isFasum(p));
    return appState.properti.filter((p) => !isFasum(p) && p.status_hunian === activeTab);
  });

  let showKategoriIuranFilter = $derived(
    activeTab === 'SEMUA' || activeTab === 'DIHUNI_PEMILIK' || activeTab === 'DISEWAKAN'
  );

  let kategoriCounts = $derived.by(() => {
    const counts = { Semua: propertiInTab.length, Aktif: 0, Pengurus: 0, 'Tidak Mampu': 0, Kosong: 0 };
    for (const p of propertiInTab) {
      if (isOccupied(p)) {
        const kat = getKategoriIuran(p);
        if (kat in counts) counts[kat] += 1;
      } else if (p.status_hunian === 'KOSONG') {
        counts.Kosong += 1;
      }
    }
    return counts;
  });

  let filteredProperti = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return propertiInTab.filter((p) => {
      if (showKategoriIuranFilter && currentKategori !== 'Semua') {
        if (currentKategori === 'Kosong') {
          const isKosongKat = isOccupied(p) ? getKategoriIuran(p) === 'Kosong' : p.status_hunian === 'KOSONG';
          if (!isKosongKat) return false;
        } else {
          if (!isOccupied(p) || getKategoriIuran(p) !== currentKategori) return false;
        }
      }
      if (!q) return true;
      return (
        String(p.nomor_rumah || '').toLowerCase().includes(q) ||
        String(p.blok || '').toLowerCase().includes(q) ||
        String(p.nama_kepala_keluarga || '').toLowerCase().includes(q) ||
        String(p.id_warga || '').toLowerCase().includes(q) ||
        String(p.no_hp || '').toLowerCase().includes(q) ||
        String(p.keterangan_iuran || '').toLowerCase().includes(q) ||
        String(p.catatan_kependudukan || '').toLowerCase().includes(q)
      );
    });
  });

  // Live total jiwa calculations for modals
  let wargaFormTotalJiwa = $derived(
    toNonNegInt(wargaForm.pria) +
      toNonNegInt(wargaForm.wanita) +
      toNonNegInt(wargaForm.anak_l) +
      toNonNegInt(wargaForm.anak_p)
  );

  let gantiFormTotalJiwa = $derived(
    toNonNegInt(gantiForm.pria) +
      toNonNegInt(gantiForm.wanita) +
      toNonNegInt(gantiForm.anak_l) +
      toNonNegInt(gantiForm.anak_p)
  );

  function selectTab(tabKey) {
    activeTab = tabKey;
    if (tabKey === 'KOSONG' || tabKey === 'FASUM' || tabKey === 'ARSIP') {
      currentKategori = 'Semua';
    }
  }

  // Modal 1 Handlers: Tambah / Edit Warga
  function openWargaModal(item = null) {
    if (item) {
      wargaForm = {
        ...createEmptyWargaForm(),
        ...item,
        nik: cleanOptional(item.nik),
        no_kk: cleanOptional(item.no_kk),
        no_hp: cleanOptional(item.no_hp),
        status_tinggal: item.status_tinggal || 'Tetap',
        kategori_iuran: getKategoriIuran(item),
        keterangan_iuran: cleanOptional(item.keterangan_iuran),
        pria: toNonNegInt(item.pria),
        wanita: toNonNegInt(item.wanita),
        anak_l: toNonNegInt(item.anak_l),
        anak_p: toNonNegInt(item.anak_p),
        catatan_kependudukan: cleanOptional(item.catatan_kependudukan)
      };
    } else {
      wargaForm = createEmptyWargaForm();
    }
    showWargaModal = true;
  }

  function openEditFromProperti(p) {
    const matched = appState.warga.find(
      (w) => (p.warga_id && w.id === p.warga_id) || (p.id_warga && w.id_warga === p.id_warga)
    );
    if (matched) {
      openWargaModal({
        ...matched,
        no_rumah: matched.no_rumah || p.nomor_rumah,
        no_kk: matched.no_kk || p.nomor_kk,
        pria: matched.pria ?? p.pria ?? 0,
        wanita: matched.wanita ?? p.wanita ?? 0,
        anak_l: matched.anak_l ?? p.anak_l ?? 0,
        anak_p: matched.anak_p ?? p.anak_p ?? 0,
        catatan_kependudukan: matched.catatan_kependudukan ?? p.catatan_kependudukan ?? ''
      });
      return;
    }
    openWargaModal({
      id: p.warga_id || '',
      id_warga: p.id_warga || '',
      nama: p.nama_kepala_keluarga || '',
      no_rumah: p.nomor_rumah || '',
      no_kk: p.nomor_kk || '',
      jenis_kelamin: p.jenis_kelamin || 'Laki-laki',
      no_hp: p.no_hp || '',
      status_tinggal: p.status_tinggal || 'Tetap',
      status_warga: p.status_warga || 'Aktif',
      kategori_iuran: p.kategori_iuran || 'Aktif',
      keterangan_iuran: p.keterangan_iuran || '',
      pria: p.pria ?? 0,
      wanita: p.wanita ?? 0,
      anak_l: p.anak_l ?? 0,
      anak_p: p.anak_p ?? 0,
      catatan_kependudukan: p.catatan_kependudukan || ''
    });
  }

  async function handleSaveWarga(e) {
    e.preventDefault();
    if (savingWarga) return;
    savingWarga = true;
    try {
      const payload = {
        nik: cleanOptional(wargaForm.nik),
        nama: String(wargaForm.nama || '').trim(),
        no_rumah: String(wargaForm.no_rumah || '').trim(),
        no_kk: cleanOptional(wargaForm.no_kk),
        jenis_kelamin: wargaForm.jenis_kelamin,
        agama: wargaForm.agama,
        tanggal_lahir: wargaForm.tanggal_lahir || undefined,
        status_tinggal: wargaForm.status_tinggal || 'Tetap',
        status_pernikahan: wargaForm.status_pernikahan || undefined,
        posisi_keluarga: wargaForm.posisi_keluarga,
        no_hp: cleanOptional(wargaForm.no_hp),
        status_warga: wargaForm.status_warga || 'Aktif',
        kategori_iuran: wargaForm.kategori_iuran || 'Aktif',
        keterangan_iuran: cleanOptional(wargaForm.keterangan_iuran),
        pria: toNonNegInt(wargaForm.pria),
        wanita: toNonNegInt(wargaForm.wanita),
        anak_l: toNonNegInt(wargaForm.anak_l),
        anak_p: toNonNegInt(wargaForm.anak_p),
        catatan_kependudukan: cleanOptional(wargaForm.catatan_kependudukan)
      };

      if (wargaForm.id || wargaForm.id_warga) {
        const targetId = wargaForm.id || wargaForm.id_warga;
        const res = await updateWarga(targetId, payload);
        showToast(`Data warga "${res?.item?.nama || payload.nama}" berhasil diperbarui.`, 'success');
      } else {
        const res = await createWarga(payload);
        showToast(`Warga baru "${res?.item?.nama || payload.nama}" berhasil ditambahkan.`, 'success');
      }
      showWargaModal = false;
      await refreshAdminData();
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan data warga.', 'danger');
    } finally {
      savingWarga = false;
    }
  }

  // Modal 2 Handlers: Ganti Penghuni / Isi Penghuni
  function openGantiModal(properti, mode = 'ganti') {
    gantiTarget = properti;
    gantiMode = mode;
    gantiForm = createEmptyGantiForm('PENYEWA');
    showGantiModal = true;
  }

  function handleJenisHubunganChange(e) {
    const val = e.currentTarget.value;
    gantiForm.jenis_hubungan = val;
    const match = JENIS_HUBUNGAN_OPTIONS.find((o) => o.value === val);
    if (match) {
      gantiForm.status_tinggal = match.defaultStatusTinggal;
    }
  }

  async function handleSubmitGanti(e) {
    e.preventDefault();
    if (savingGanti || !gantiTarget) return;
    const namaTrimmed = String(gantiForm.nama || '').trim();
    if (!namaTrimmed) {
      showToast('Nama kepala keluarga wajib diisi.', 'warning');
      return;
    }
    savingGanti = true;
    try {
      const payload = {
        nama: namaTrimmed,
        no_kk: cleanOptional(gantiForm.no_kk),
        nik: cleanOptional(gantiForm.nik),
        jenis_kelamin: gantiForm.jenis_kelamin || 'Laki-laki',
        no_hp: cleanOptional(gantiForm.no_hp),
        jenis_hubungan: gantiForm.jenis_hubungan || 'PENYEWA',
        status_tinggal: gantiForm.status_tinggal || 'Kontrak',
        kategori_iuran: gantiForm.kategori_iuran || 'Aktif',
        keterangan_iuran: cleanOptional(gantiForm.keterangan_iuran),
        tanggal_masuk: gantiForm.tanggal_masuk || getTodayIso(),
        pria: toNonNegInt(gantiForm.pria),
        wanita: toNonNegInt(gantiForm.wanita),
        anak_l: toNonNegInt(gantiForm.anak_l),
        anak_p: toNonNegInt(gantiForm.anak_p),
        catatan_kependudukan: cleanOptional(gantiForm.catatan_kependudukan)
      };

      const res = await gantiPenghuniProperti(gantiTarget.properti_id, payload);
      const labelAksi = gantiMode === 'isi' ? 'diisi' : 'diperbarui';
      showToast(
        res?.message || `Penghuni rumah ${gantiTarget.nomor_rumah} berhasil ${labelAksi}.`,
        'success'
      );
      showGantiModal = false;
      gantiTarget = null;
      await refreshAdminData();
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui penghuni rumah.', 'danger');
    } finally {
      savingGanti = false;
    }
  }

  // Modal 3 Handlers: Kosongkan Rumah
  function openKosongkanModal(properti) {
    kosongkanTarget = properti;
    kosongkanForm = {
      tanggal_keluar: getTodayIso(),
      alasan: ''
    };
    showKosongkanModal = true;
  }

  async function handleSubmitKosongkan(e) {
    e.preventDefault();
    if (savingKosongkan || !kosongkanTarget) return;
    savingKosongkan = true;
    try {
      const payload = {
        tanggal_keluar: kosongkanForm.tanggal_keluar || getTodayIso(),
        alasan: cleanOptional(kosongkanForm.alasan)
      };
      const res = await kosongkanProperti(kosongkanTarget.properti_id, payload);
      showToast(
        res?.message || `Rumah ${kosongkanTarget.nomor_rumah} berhasil dikosongkan.`,
        'success'
      );
      showKosongkanModal = false;
      kosongkanTarget = null;
      await refreshAdminData();
    } catch (err) {
      showToast(err?.message || 'Gagal mengosongkan rumah.', 'danger');
    } finally {
      savingKosongkan = false;
    }
  }

  // Modal 4 Handlers: Riwayat Penghuni
  async function loadRiwayat(properti) {
    if (!properti?.properti_id) return;
    loadingRiwayat = true;
    riwayatError = '';
    try {
      const res = await getRiwayatProperti(properti.properti_id);
      riwayatData = {
        properti: res?.properti || properti,
        riwayat: Array.isArray(res?.riwayat) ? res.riwayat : []
      };
    } catch (err) {
      riwayatError = err?.message || 'Gagal memuat riwayat penghuni rumah.';
      riwayatData = { properti, riwayat: [] };
    } finally {
      loadingRiwayat = false;
    }
  }

  function openRiwayatModal(properti) {
    riwayatTarget = properti;
    riwayatData = { properti, riwayat: [] };
    showRiwayatModal = true;
    loadRiwayat(properti);
  }

  // Arsip Warga Actions (Zero Regression)
  async function ubahStatus(w, status) {
    const targetId = w.id || w.id_warga;
    if (busyId) return;
    busyId = targetId;
    try {
      await updateWargaStatus(targetId, status);
      showToast(`Status ${w.nama} diubah menjadi ${status}.`, 'info');
      await refreshAdminData();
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
          showToast(`Data warga "${w.nama}" telah dihapus.`, 'warning');
          await refreshAdminData();
        } catch (err) {
          showToast(err?.message || 'Gagal menghapus data warga.', 'danger');
        }
      }
    });
  }

  $effect(() => {
    function onKey(e) {
      if (e.key !== 'Escape') return;
      if (showRiwayatModal) showRiwayatModal = false;
      else if (showKosongkanModal && !savingKosongkan) showKosongkanModal = false;
      else if (showGantiModal && !savingGanti) showGantiModal = false;
      else if (showWargaModal && !savingWarga) showWargaModal = false;
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
</script>

<!-- Demographic Summary Cards -->
<div class="row g-3 mb-4">
  <div class="col-12 col-sm-6 col-xl-3">
    <div class="ap-kpi-card d-flex flex-column justify-content-between">
      <div class="d-flex align-items-start justify-content-between gap-2">
        <div>
          <div class="small text-ink-muted fw-semibold">Total Rumah</div>
          <div class="fs-3 fw-bold font-display text-ink tabular-nums mt-1">{demografi.total_rumah}</div>
        </div>
        <span class="ap-kpi-icon accent" aria-hidden="true">
          <i class="fa-solid fa-house-chimney"></i>
        </span>
      </div>
      <div class="mt-3 d-flex align-items-center justify-content-between gap-2 small">
        <span class="text-ink-muted">Rumah Tinggal</span>
        <span class="ap-badge ap-badge-indigo tabular-nums">{demografi.total_fasum} Fasum</span>
      </div>
    </div>
  </div>

  <div class="col-12 col-sm-6 col-xl-3">
    <div class="ap-kpi-card d-flex flex-column justify-content-between">
      <div class="d-flex align-items-start justify-content-between gap-2">
        <div>
          <div class="small text-ink-muted fw-semibold">KK Aktif</div>
          <div class="fs-3 fw-bold font-display text-ink tabular-nums mt-1">{demografi.kk_aktif}</div>
        </div>
        <span class="ap-kpi-icon emerald" aria-hidden="true">
          <i class="fa-solid fa-people-roof"></i>
        </span>
      </div>
      <div class="mt-3 d-flex align-items-center justify-content-between gap-2 small">
        <span class="text-ink-muted">Tingkat hunian</span>
        <span class="ap-badge ap-badge-success tabular-nums">{hunianPersen}% terisi</span>
      </div>
    </div>
  </div>

  <div class="col-12 col-sm-6 col-xl-3">
    <div class="ap-kpi-card d-flex flex-column justify-content-between">
      <div class="d-flex align-items-start justify-content-between gap-2">
        <div>
          <div class="small text-ink-muted fw-semibold">Status Hunian</div>
          <div class="fw-bold font-display text-ink tabular-nums mt-2" style="font-size: 0.95rem;">
            {demografi.dihuni_pemilik} Milik &bull; {demografi.disewakan} Sewa &bull; {demografi.kosong} Kosong
          </div>
        </div>
        <span class="ap-kpi-icon amber" aria-hidden="true">
          <i class="fa-solid fa-house-circle-check"></i>
        </span>
      </div>
      <div class="mt-3 d-flex flex-wrap gap-1">
        <span class="ap-badge ap-badge-success tabular-nums">Milik {demografi.dihuni_pemilik}</span>
        <span class="ap-badge ap-badge-info tabular-nums">Sewa {demografi.disewakan}</span>
        <span class="ap-badge ap-badge-warning tabular-nums">Kosong {demografi.kosong}</span>
      </div>
    </div>
  </div>

  <div class="col-12 col-sm-6 col-xl-3">
    <div class="ap-kpi-card d-flex flex-column justify-content-between">
      <div class="d-flex align-items-start justify-content-between gap-2">
        <div>
          <div class="small text-ink-muted fw-semibold">Total Jiwa</div>
          <div class="fs-3 fw-bold font-display text-ink tabular-nums mt-1">
            {demografi.total_jiwa} <span class="fs-6 fw-semibold text-ink-muted">Jiwa</span>
          </div>
        </div>
        <span class="ap-kpi-icon rose" aria-hidden="true">
          <i class="fa-solid fa-users"></i>
        </span>
      </div>
      <div class="mt-3 small text-ink-secondary tabular-nums">
        Pria <b>{demografi.total_pria}</b> &bull; Wanita <b>{demografi.total_wanita}</b> &bull; Anak L
        <b>{demografi.total_anak_l}</b> &bull; Anak P <b>{demografi.total_anak_p}</b>
      </div>
    </div>
  </div>
</div>

<!-- Primary Status Rumah Filter Tabs + Arsip Pindah -->
<div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
  <div class="ap-tabs" role="tablist" aria-label="Filter status properti dan arsip">
    {#each PRIMARY_TABS as tab (tab.key)}
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === tab.key}
        class="ap-tab-btn"
        class:active={activeTab === tab.key}
        onclick={() => selectTab(tab.key)}
      >
        <span>{tab.label}</span>
        <span class="ap-tab-count tabular-nums">{tabCounts[tab.key] ?? 0}</span>
      </button>
    {/each}
  </div>

  {#if appState.isLoggedIn}
    <button type="button" class="btn btn-primary px-3 py-2 ap-btn-mobile-full" onclick={() => openWargaModal()}>
      <i class="fa-solid fa-user-plus me-1"></i> Tambah Warga
    </button>
  {/if}
</div>

<!-- Search & Secondary Filter Toolbar -->
<div class="ap-card mb-4">
  <div class="p-3 d-flex flex-column gap-3">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
      <div class="input-icon-wrap flex-grow-1 ap-search-wide">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input
          type="text"
          class="form-control"
          placeholder={activeTab === 'ARSIP'
            ? 'Cari NIK, nama, kode warga, no. rumah, atau keterangan...'
            : 'Cari nama KK, no. rumah, blok, kode warga, atau no. HP...'}
          bind:value={search}
        />
      </div>
      <span class="small text-ink-muted tabular-nums">
        {#if activeTab === 'ARSIP'}
          Menampilkan <b class="text-ink">{filteredArchivedWarga.length}</b> dari
          <b class="text-ink">{archivedWargaAll.length}</b> arsip warga
        {:else}
          Menampilkan <b class="text-ink">{filteredProperti.length}</b> dari
          <b class="text-ink">{propertiInTab.length}</b> properti
        {/if}
      </span>
    </div>

    {#if activeTab === 'ARSIP'}
      <div class="d-flex flex-wrap align-items-center gap-2" role="group" aria-label="Filter status arsip warga">
        <span class="small text-ink-muted fw-semibold me-1">Status Arsip:</span>
        {#each ['Semua', 'Pindah', 'Meninggal'] as st (st)}
          <button
            type="button"
            class="ap-tab-btn py-1 px-2"
            class:active={arsipStatusFilter === st}
            style="font-size: 0.78rem; border: 1px solid var(--border);"
            aria-pressed={arsipStatusFilter === st}
            onclick={() => (arsipStatusFilter = st)}
          >
            <span>{st === 'Semua' ? 'Semua Arsip' : st}</span>
            <span class="ap-tab-count tabular-nums">{arsipCounts[st] ?? 0}</span>
          </button>
        {/each}
      </div>
    {:else if showKategoriIuranFilter}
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
    {/if}
  </div>
</div>

<!-- Main Content: Master Property View OR Arsip Pindah View -->
{#if activeTab !== 'ARSIP'}
  <!-- Desktop Property Table -->
  <div class="ap-table-wrap d-none d-md-block">
    <div class="table-responsive">
      <table class="table ap-table table-hover">
        <thead>
          <tr>
            <th>No. Rumah</th>
            <th>Status Hunian</th>
            <th>Kepala Keluarga &amp; Kontak</th>
            <th>Demografi</th>
            <th>Kategori Iuran</th>
            {#if appState.isLoggedIn}
              <th class="text-end">Aksi</th>
            {/if}
          </tr>
        </thead>
        <tbody>
          {#each filteredProperti as p (p.properti_id)}
            {@const meta = getStatusHunianMeta(isFasum(p) ? 'FASUM' : p.status_hunian)}
            {@const occupied = isOccupied(p)}
            {@const fasum = isFasum(p)}
            {@const katIuran = getKategoriIuran(p)}
            {@const ketIuran = cleanOptional(p.keterangan_iuran)}
            {@const catatanDem = cleanOptional(p.catatan_kependudukan)}
            {@const riwayatCount = Number(p.jumlah_riwayat_penghuni ?? 0)}
            <tr>
              <td>
                <div class="fw-bold text-ink tabular-nums">{p.nomor_rumah}</div>
                {#if p.blok}
                  <small class="text-ink-muted">Blok {p.blok}</small>
                {/if}
              </td>
              <td>
                <span class="ap-badge {meta.badgeClass}">
                  <i class="fa-solid {meta.icon}"></i>
                  <span>{meta.shortLabel}</span>
                </span>
              </td>
              <td>
                {#if occupied}
                  <div class="d-flex align-items-center gap-2">
                    <span class="ap-avatar" style="width: 34px; height: 34px; font-size: 0.8rem;">
                      {(p.nama_kepala_keluarga || '?').slice(0, 1).toUpperCase()}
                    </span>
                    <div class="min-w-0">
                      <div class="fw-semibold text-ink d-flex flex-wrap align-items-center gap-1">
                        <span>{p.nama_kepala_keluarga}</span>
                        {#if p.id_warga}
                          <span class="badge rounded-pill text-bg-secondary bg-opacity-25 text-ink-secondary fw-normal" style="font-size: 0.68rem;">
                            {p.id_warga}
                          </span>
                        {/if}
                      </div>
                      <div class="small text-ink-muted tabular-nums">
                        {#if cleanOptional(p.no_hp)}
                          <i class="fa-solid fa-phone fa-xs me-1"></i>{p.no_hp}
                        {:else}
                          <span class="fst-italic opacity-75">No. HP belum ada</span>
                        {/if}
                      </div>
                      {#if ketIuran}
                        <small class="text-ink-secondary d-block" style="font-size: 0.72rem; line-height: 1.25;">
                          {ketIuran}
                        </small>
                      {/if}
                    </div>
                  </div>
                {:else if fasum}
                  <div class="fw-semibold text-ink-secondary">
                    {cleanOptional(p.nama_kepala_keluarga) || 'Fasilitas Umum'}
                  </div>
                  {#if catatanDem}
                    <small class="text-ink-muted d-block">{catatanDem}</small>
                  {/if}
                {:else}
                  <div class="text-ink-muted fst-italic small">Rumah Kosong &mdash; Belum berpenghuni</div>
                {/if}
              </td>
              <td>
                {#if occupied}
                  <div class="fw-semibold text-ink tabular-nums">
                    {Number(p.jumlah_jiwa ?? 0)} jiwa
                  </div>
                  <div class="text-ink-muted tabular-nums" style="font-size: 0.74rem;">
                    P:{toNonNegInt(p.pria)} &bull; W:{toNonNegInt(p.wanita)} &bull; AL:{toNonNegInt(p.anak_l)} &bull; AP:{toNonNegInt(p.anak_p)}
                  </div>
                  {#if catatanDem}
                    <small class="text-ink-secondary d-block" style="font-size: 0.72rem; line-height: 1.25;">
                      {catatanDem}
                    </small>
                  {/if}
                {:else}
                  <span class="text-ink-muted small">&mdash;</span>
                {/if}
              </td>
              <td>
                {#if occupied}
                  <span class="ap-badge {getKategoriIuranBadgeClass(katIuran)}">{katIuran}</span>
                {:else if fasum}
                  <span class="ap-badge ap-badge-indigo">Fasum</span>
                {:else}
                  <span class="ap-badge ap-badge-neutral">Kosong</span>
                {/if}
              </td>
              {#if appState.isLoggedIn}
                <td class="text-end text-nowrap">
                  {#if fasum}
                    <span class="small text-ink-muted fst-italic">Non-Hunian</span>
                  {:else if occupied}
                    <div class="d-inline-flex align-items-center gap-1">
                      <button
                        type="button"
                        class="btn-icon-sm"
                        aria-label="Edit data {p.nama_kepala_keluarga || p.nomor_rumah}"
                        title="Edit Data"
                        onclick={() => openEditFromProperti(p)}
                      >
                        <i class="fa-solid fa-pen small"></i>
                      </button>
                      <button
                        type="button"
                        class="btn-icon-sm success"
                        aria-label="Ganti penghuni rumah {p.nomor_rumah}"
                        title="Ganti Penghuni"
                        onclick={() => openGantiModal(p, 'ganti')}
                      >
                        <i class="fa-solid fa-people-arrows small"></i>
                      </button>
                      <button
                        type="button"
                        class="btn-icon-sm warning"
                        aria-label="Kosongkan rumah {p.nomor_rumah}"
                        title="Kosongkan Rumah"
                        onclick={() => openKosongkanModal(p)}
                      >
                        <i class="fa-solid fa-house-circle-xmark small"></i>
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm btn-surface py-1 px-2 d-inline-flex align-items-center gap-1"
                        aria-label="Riwayat penghuni rumah {p.nomor_rumah}"
                        title="Riwayat Penghuni"
                        onclick={() => openRiwayatModal(p)}
                      >
                        <i class="fa-solid fa-clock-rotate-left small"></i>
                        {#if riwayatCount > 0}
                          <span class="tabular-nums small fw-semibold">{riwayatCount}</span>
                        {/if}
                      </button>
                    </div>
                  {:else}
                    <div class="d-inline-flex align-items-center gap-1">
                      <button
                        type="button"
                        class="btn btn-sm btn-soft-accent py-1 px-2 d-inline-flex align-items-center gap-1"
                        onclick={() => openGantiModal(p, 'isi')}
                      >
                        <i class="fa-solid fa-user-plus small"></i>
                        <span>Isi Penghuni</span>
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm btn-surface py-1 px-2 d-inline-flex align-items-center gap-1"
                        aria-label="Riwayat penghuni rumah {p.nomor_rumah}"
                        title="Riwayat Penghuni"
                        onclick={() => openRiwayatModal(p)}
                      >
                        <i class="fa-solid fa-clock-rotate-left small"></i>
                        {#if riwayatCount > 0}
                          <span class="tabular-nums small fw-semibold">{riwayatCount}</span>
                        {/if}
                      </button>
                    </div>
                  {/if}
                </td>
              {/if}
            </tr>
          {:else}
            <tr>
              <td colspan={appState.isLoggedIn ? 6 : 5} class="text-center py-5 text-ink-muted small">
                <i class="fa-regular fa-folder-open fa-lg d-block mb-2"></i>
                Tidak ada data properti yang sesuai filter.
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  <!-- Mobile Property Cards -->
  <div class="d-md-none d-flex flex-column gap-3">
    {#each filteredProperti as p (p.properti_id)}
      {@const meta = getStatusHunianMeta(isFasum(p) ? 'FASUM' : p.status_hunian)}
      {@const occupied = isOccupied(p)}
      {@const fasum = isFasum(p)}
      {@const katIuran = getKategoriIuran(p)}
      {@const ketIuran = cleanOptional(p.keterangan_iuran)}
      {@const catatanDem = cleanOptional(p.catatan_kependudukan)}
      {@const riwayatCount = Number(p.jumlah_riwayat_penghuni ?? 0)}
      <div class="ap-card p-3">
        <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
          <div>
            <div class="fw-bold text-ink tabular-nums">
              {p.nomor_rumah}
              {#if p.blok}
                <span class="small fw-normal text-ink-muted ms-1">Blok {p.blok}</span>
              {/if}
            </div>
          </div>
          <div class="d-flex flex-wrap justify-content-end gap-1">
            <span class="ap-badge {meta.badgeClass}">
              <i class="fa-solid {meta.icon}"></i>
              <span>{meta.shortLabel}</span>
            </span>
            {#if occupied}
              <span class="ap-badge {getKategoriIuranBadgeClass(katIuran)}">{katIuran}</span>
            {/if}
          </div>
        </div>

        {#if occupied}
          <div class="d-flex align-items-center gap-2 mb-2">
            <span class="ap-avatar" style="width: 34px; height: 34px; font-size: 0.8rem;">
              {(p.nama_kepala_keluarga || '?').slice(0, 1).toUpperCase()}
            </span>
            <div class="min-w-0">
              <div class="fw-semibold text-ink">
                {p.nama_kepala_keluarga}
                {#if p.id_warga}
                  <span class="small text-ink-muted fw-normal">({p.id_warga})</span>
                {/if}
              </div>
              <div class="small text-ink-muted tabular-nums">
                {cleanOptional(p.no_hp) || 'No. HP belum ada'}
              </div>
            </div>
          </div>
          <div class="ap-well px-2 py-2 mb-2 small d-flex flex-wrap justify-content-between gap-1 tabular-nums">
            <span class="fw-semibold text-ink">{Number(p.jumlah_jiwa ?? 0)} Jiwa</span>
            <span class="text-ink-muted">
              P:{toNonNegInt(p.pria)} &bull; W:{toNonNegInt(p.wanita)} &bull; AL:{toNonNegInt(p.anak_l)} &bull; AP:{toNonNegInt(p.anak_p)}
            </span>
          </div>
          {#if ketIuran || catatanDem}
            <div class="small text-ink-secondary mb-2">
              {ketIuran || catatanDem}
            </div>
          {/if}
        {:else if fasum}
          <div class="small text-ink-secondary mb-2">
            {cleanOptional(p.nama_kepala_keluarga) || 'Fasilitas Umum'}
            {#if catatanDem}
              <span class="d-block text-ink-muted">{catatanDem}</span>
            {/if}
          </div>
        {:else}
          <div class="small text-ink-muted fst-italic mb-2">Rumah Kosong &mdash; Belum berpenghuni</div>
        {/if}

        {#if appState.isLoggedIn && !fasum}
          <div class="d-flex flex-wrap gap-2 pt-2 border-top" style="border-color: var(--border-subtle) !important;">
            {#if occupied}
              <button type="button" class="btn btn-sm btn-surface flex-fill" onclick={() => openEditFromProperti(p)}>
                <i class="fa-solid fa-pen me-1"></i>Edit
              </button>
              <button type="button" class="btn btn-sm btn-soft-accent flex-fill" onclick={() => openGantiModal(p, 'ganti')}>
                <i class="fa-solid fa-people-arrows me-1"></i>Ganti
              </button>
              <button type="button" class="btn btn-sm btn-surface flex-fill" onclick={() => openKosongkanModal(p)}>
                <i class="fa-solid fa-house-circle-xmark me-1"></i>Kosongkan
              </button>
              <button type="button" class="btn btn-sm btn-surface" onclick={() => openRiwayatModal(p)}>
                <i class="fa-solid fa-clock-rotate-left me-1"></i>Riwayat
                {#if riwayatCount > 0}
                  <span class="tabular-nums">({riwayatCount})</span>
                {/if}
              </button>
            {:else}
              <button type="button" class="btn btn-sm btn-soft-accent flex-fill" onclick={() => openGantiModal(p, 'isi')}>
                <i class="fa-solid fa-user-plus me-1"></i>Isi Penghuni
              </button>
              <button type="button" class="btn btn-sm btn-surface" onclick={() => openRiwayatModal(p)}>
                <i class="fa-solid fa-clock-rotate-left me-1"></i>Riwayat
                {#if riwayatCount > 0}
                  <span class="tabular-nums">({riwayatCount})</span>
                {/if}
              </button>
            {/if}
          </div>
        {/if}
      </div>
    {:else}
      <div class="ap-card p-5 text-center text-ink-muted small">
        <i class="fa-regular fa-folder-open fa-lg d-block mb-2"></i>
        Tidak ada data properti yang sesuai filter.
      </div>
    {/each}
  </div>
{:else}
  <!-- Arsip Pindah & Meninggal Table -->
  <div class="ap-table-wrap">
    <div class="table-responsive">
      <table class="table ap-table table-hover">
        <thead>
          <tr>
            <th>NIK</th>
            <th>Nama Lengkap</th>
            <th>No. Rumah</th>
            <th>Status</th>
            <th>Demografi</th>
            <th>No. HP</th>
            {#if appState.isLoggedIn}
              <th class="text-center">Aksi</th>
            {/if}
          </tr>
        </thead>
        <tbody>
          {#each filteredArchivedWarga as w (w.id || w.id_warga)}
            {@const ketIuran = cleanOptional(w.keterangan_iuran)}
            {@const jiwa = Number(w.jumlah_jiwa ?? 0)}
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
                    {(w.nama || '?').slice(0, 1).toUpperCase()}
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
              <td><span class="ap-badge ap-badge-neutral">{w.no_rumah || '-'}</span></td>
              <td>
                <span class="ap-badge {getStatusWargaBadgeClass(w.status_warga)}">
                  {w.status_warga || 'Pindah'}
                </span>
              </td>
              <td class="small text-ink-secondary tabular-nums">
                {#if jiwa > 0}
                  <span class="fw-semibold text-ink">{jiwa} jiwa</span>
                  <div class="text-ink-muted" style="font-size: 0.72rem;">
                    P:{toNonNegInt(w.pria)} W:{toNonNegInt(w.wanita)} AL:{toNonNegInt(w.anak_l)} AP:{toNonNegInt(w.anak_p)}
                  </div>
                {:else}
                  <span class="text-ink-muted">&mdash;</span>
                {/if}
              </td>
              <td class="small text-ink-secondary tabular-nums">
                {#if cleanOptional(w.no_hp)}
                  {w.no_hp}
                {:else}
                  <span class="text-ink-muted fst-italic opacity-75">Belum ada</span>
                {/if}
              </td>
              {#if appState.isLoggedIn}
                <td class="text-center text-nowrap">
                  <div class="d-inline-flex align-items-center gap-1">
                    <button
                      type="button"
                      class="btn-icon-sm"
                      aria-label="Edit {w.nama}"
                      title="Edit"
                      onclick={() => openWargaModal(w)}
                    >
                      <i class="fa-solid fa-pen small"></i>
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm btn-soft-accent py-1 px-2"
                      disabled={busyId === (w.id || w.id_warga)}
                      onclick={() => ubahStatus(w, 'Aktif')}
                    >
                      Pulihkan
                    </button>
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
              {/if}
            </tr>
          {:else}
            <tr>
              <td colspan={appState.isLoggedIn ? 7 : 6} class="text-center py-5 text-ink-muted small">
                <i class="fa-regular fa-folder-open fa-lg d-block mb-2"></i>
                Tidak ada data warga pada arsip ini.
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
{/if}

<!-- MODAL 1: Tambah / Edit Data Warga (with Demographic Inputs) -->
{#if showWargaModal}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingWarga) showWargaModal = false;
    }}
  >
    <div class="ap-modal-card" style="max-width: 580px;" role="dialog" aria-modal="true" aria-label="Form Data Warga">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon accent" style="width: 36px; height: 36px;">
            <i class="fa-solid {wargaForm.id || wargaForm.id_warga ? 'fa-user-pen' : 'fa-user-plus'}"></i>
          </span>
          <h5 class="fw-bold font-display mb-0">
            {wargaForm.id || wargaForm.id_warga ? 'Edit Data Warga' : 'Tambah Warga Baru'}
          </h5>
        </div>
        <button
          type="button"
          class="btn-icon-sm"
          aria-label="Tutup"
          disabled={savingWarga}
          onclick={() => (showWargaModal = false)}
        >
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <form onsubmit={handleSaveWarga}>
        <div class="ap-modal-body">
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="wNama">Nama Lengkap</label>
            <input id="wNama" type="text" class="form-control" bind:value={wargaForm.nama} required />
          </div>
          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="wRumah">No. Rumah / Blok</label>
              <input id="wRumah" type="text" class="form-control" maxlength="30" bind:value={wargaForm.no_rumah} required />
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="wNoKk">No. KK (Opsional)</label>
              <input
                id="wNoKk"
                type="text"
                class="form-control tabular-nums"
                maxlength="20"
                placeholder="Kosongkan jika belum ada"
                bind:value={wargaForm.no_kk}
              />
            </div>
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
                bind:value={wargaForm.nik}
              />
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="wHp">No. HP / WhatsApp (Opsional)</label>
              <input
                id="wHp"
                type="text"
                class="form-control tabular-nums"
                maxlength="20"
                placeholder="Kosongkan jika belum ada"
                bind:value={wargaForm.no_hp}
              />
            </div>
          </div>
          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-4">
              <label class="form-label small fw-semibold" for="wJk">Jenis Kelamin</label>
              <select id="wJk" class="form-select" bind:value={wargaForm.jenis_kelamin}>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div class="col-12 col-sm-4">
              <label class="form-label small fw-semibold" for="wStatusTinggal">Status Tinggal</label>
              <select id="wStatusTinggal" class="form-select" bind:value={wargaForm.status_tinggal}>
                <option value="Tetap">Tetap</option>
                <option value="Kontrak">Kontrak</option>
                <option value="Kost">Kost</option>
                <option value="Domisili">Domisili</option>
              </select>
            </div>
            <div class="col-12 col-sm-4">
              <label class="form-label small fw-semibold" for="wPosisi">Posisi Keluarga</label>
              <select id="wPosisi" class="form-select" bind:value={wargaForm.posisi_keluarga}>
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
              <select id="wKategoriIuran" class="form-select" bind:value={wargaForm.kategori_iuran}>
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
                bind:value={wargaForm.keterangan_iuran}
              />
            </div>
          </div>

          <!-- Demographic Section -->
          <div class="ap-well p-3">
            <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
              <span class="small fw-bold text-ink">
                <i class="fa-solid fa-users me-1 text-accent"></i>Data Demografi Penghuni
              </span>
              <span class="ap-badge ap-badge-accent tabular-nums">Total: {wargaFormTotalJiwa} Jiwa</span>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6 col-sm-3">
                <label class="form-label small text-ink-secondary mb-1" for="wPria">Pria</label>
                <input
                  id="wPria"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control form-control-sm tabular-nums"
                  bind:value={wargaForm.pria}
                />
              </div>
              <div class="col-6 col-sm-3">
                <label class="form-label small text-ink-secondary mb-1" for="wWanita">Wanita</label>
                <input
                  id="wWanita"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control form-control-sm tabular-nums"
                  bind:value={wargaForm.wanita}
                />
              </div>
              <div class="col-6 col-sm-3">
                <label class="form-label small text-ink-secondary mb-1" for="wAnakL">Anak L</label>
                <input
                  id="wAnakL"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control form-control-sm tabular-nums"
                  bind:value={wargaForm.anak_l}
                />
              </div>
              <div class="col-6 col-sm-3">
                <label class="form-label small text-ink-secondary mb-1" for="wAnakP">Anak P</label>
                <input
                  id="wAnakP"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control form-control-sm tabular-nums"
                  bind:value={wargaForm.anak_p}
                />
              </div>
            </div>
            <div>
              <label class="form-label small text-ink-secondary mb-1" for="wCatatanDem">
                Catatan Kependudukan (Opsional)
              </label>
              <input
                id="wCatatanDem"
                type="text"
                class="form-control form-control-sm"
                maxlength="200"
                placeholder="Mis. KTP luar daerah / kost karyawan"
                bind:value={wargaForm.catatan_kependudukan}
              />
            </div>
          </div>
        </div>
        <div class="ap-modal-footer">
          <button
            type="button"
            class="btn btn-surface"
            disabled={savingWarga}
            onclick={() => (showWargaModal = false)}
          >
            Tutup
          </button>
          <button type="submit" class="btn btn-primary px-4" disabled={savingWarga}>
            {#if savingWarga}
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

<!-- MODAL 2: Ganti Penghuni / Isi Penghuni -->
{#if showGantiModal && gantiTarget}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingGanti) showGantiModal = false;
    }}
  >
    <div
      class="ap-modal-card"
      style="max-width: 600px;"
      role="dialog"
      aria-modal="true"
      aria-label={gantiMode === 'isi' ? 'Isi Penghuni Rumah' : 'Ganti Penghuni Rumah'}
    >
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon {gantiMode === 'isi' ? 'accent' : 'emerald'}" style="width: 36px; height: 36px;">
            <i class="fa-solid {gantiMode === 'isi' ? 'fa-house-user' : 'fa-people-arrows'}"></i>
          </span>
          <div>
            <h5 class="fw-bold font-display mb-0">
              {gantiMode === 'isi' ? 'Isi Penghuni Rumah' : 'Ganti Penghuni Rumah'}
            </h5>
            <small class="text-ink-muted">
              Rumah <b class="text-ink">{gantiTarget.nomor_rumah}</b>
              {#if gantiTarget.blok}&bull; Blok {gantiTarget.blok}{/if}
            </small>
          </div>
        </div>
        <button
          type="button"
          class="btn-icon-sm"
          aria-label="Tutup"
          disabled={savingGanti}
          onclick={() => (showGantiModal = false)}
        >
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <form onsubmit={handleSubmitGanti}>
        <div class="ap-modal-body">
          {#if gantiMode === 'ganti' && cleanOptional(gantiTarget.nama_kepala_keluarga)}
            <div
              class="ap-well p-3 mb-3 d-flex align-items-start gap-2 small"
              style="border-left: 3px solid var(--amber);"
            >
              <i class="fa-solid fa-circle-info mt-1" style="color: var(--amber);"></i>
              <div>
                Penghuni saat ini <b class="text-ink">{gantiTarget.nama_kepala_keluarga}</b> akan diarsipkan
                otomatis ke status <span class="ap-badge ap-badge-warning">Pindah</span> dan tercatat pada riwayat
                hunian rumah ini.
              </div>
            </div>
          {/if}

          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="gTanggalMasuk">Tanggal Masuk</label>
              <input
                id="gTanggalMasuk"
                type="date"
                class="form-control tabular-nums"
                bind:value={gantiForm.tanggal_masuk}
                required
              />
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="gHubungan">Jenis Hubungan Hunian</label>
              <select
                id="gHubungan"
                class="form-select"
                value={gantiForm.jenis_hubungan}
                onchange={handleJenisHubunganChange}
              >
                {#each JENIS_HUBUNGAN_OPTIONS as opt (opt.value)}
                  <option value={opt.value}>{opt.label}</option>
                {/each}
              </select>
            </div>
          </div>

          <div class="mb-3">
            <label class="form-label small fw-semibold" for="gNama">Nama Kepala Keluarga Baru</label>
            <input
              id="gNama"
              type="text"
              class="form-control"
              placeholder="Masukkan nama lengkap kepala keluarga"
              bind:value={gantiForm.nama}
              required
            />
          </div>

          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="gJk">Jenis Kelamin</label>
              <select id="gJk" class="form-select" bind:value={gantiForm.jenis_kelamin}>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="gHp">No. HP / WhatsApp (Opsional)</label>
              <input
                id="gHp"
                type="text"
                class="form-control tabular-nums"
                maxlength="20"
                placeholder="08xxxxxxxxxx"
                bind:value={gantiForm.no_hp}
              />
            </div>
          </div>

          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="gNoKk">No. KK (Opsional)</label>
              <input
                id="gNoKk"
                type="text"
                class="form-control tabular-nums"
                maxlength="20"
                placeholder="Otomatis dibuat jika dikosongkan"
                bind:value={gantiForm.no_kk}
              />
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label small fw-semibold" for="gNik">NIK (Opsional)</label>
              <input
                id="gNik"
                type="text"
                class="form-control tabular-nums"
                maxlength="16"
                placeholder="16 digit NIK"
                bind:value={gantiForm.nik}
              />
            </div>
          </div>

          <div class="row g-3 mb-3">
            <div class="col-12 col-sm-4">
              <label class="form-label small fw-semibold" for="gStatusTinggal">Status Tinggal</label>
              <select id="gStatusTinggal" class="form-select" bind:value={gantiForm.status_tinggal}>
                <option value="Tetap">Tetap</option>
                <option value="Kontrak">Kontrak</option>
                <option value="Kost">Kost</option>
                <option value="Domisili">Domisili</option>
              </select>
            </div>
            <div class="col-12 col-sm-4">
              <label class="form-label small fw-semibold" for="gKategoriIuran">Kategori Iuran</label>
              <select id="gKategoriIuran" class="form-select" bind:value={gantiForm.kategori_iuran}>
                {#each KATEGORI_IURAN_OPTIONS as opt (opt.value)}
                  <option value={opt.value}>{opt.shortLabel}</option>
                {/each}
              </select>
            </div>
            <div class="col-12 col-sm-4">
              <label class="form-label small fw-semibold" for="gKetIuran">Keterangan Iuran</label>
              <input
                id="gKetIuran"
                type="text"
                class="form-control"
                maxlength="120"
                placeholder="Opsional"
                bind:value={gantiForm.keterangan_iuran}
              />
            </div>
          </div>

          <!-- Demographic Counts -->
          <div class="ap-well p-3">
            <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
              <span class="small fw-bold text-ink">
                <i class="fa-solid fa-users me-1 text-accent"></i>Jumlah Penghuni Baru
              </span>
              <span class="ap-badge ap-badge-accent tabular-nums">Total: {gantiFormTotalJiwa} Jiwa</span>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6 col-sm-3">
                <label class="form-label small text-ink-secondary mb-1" for="gPria">Pria</label>
                <input
                  id="gPria"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control form-control-sm tabular-nums"
                  bind:value={gantiForm.pria}
                />
              </div>
              <div class="col-6 col-sm-3">
                <label class="form-label small text-ink-secondary mb-1" for="gWanita">Wanita</label>
                <input
                  id="gWanita"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control form-control-sm tabular-nums"
                  bind:value={gantiForm.wanita}
                />
              </div>
              <div class="col-6 col-sm-3">
                <label class="form-label small text-ink-secondary mb-1" for="gAnakL">Anak L</label>
                <input
                  id="gAnakL"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control form-control-sm tabular-nums"
                  bind:value={gantiForm.anak_l}
                />
              </div>
              <div class="col-6 col-sm-3">
                <label class="form-label small text-ink-secondary mb-1" for="gAnakP">Anak P</label>
                <input
                  id="gAnakP"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control form-control-sm tabular-nums"
                  bind:value={gantiForm.anak_p}
                />
              </div>
            </div>
            <div>
              <label class="form-label small text-ink-secondary mb-1" for="gCatatanDem">
                Catatan Kependudukan (Opsional)
              </label>
              <input
                id="gCatatanDem"
                type="text"
                class="form-control form-control-sm"
                maxlength="200"
                placeholder="Mis. Kontrak 1 tahun / keluarga muda"
                bind:value={gantiForm.catatan_kependudukan}
              />
            </div>
          </div>
        </div>

        <div class="ap-modal-footer">
          <button
            type="button"
            class="btn btn-surface"
            disabled={savingGanti}
            onclick={() => (showGantiModal = false)}
          >
            Batal
          </button>
          <button type="submit" class="btn btn-primary px-4" disabled={savingGanti}>
            {#if savingGanti}
              <i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...
            {:else}
              {gantiMode === 'isi' ? 'Simpan Penghuni' : 'Simpan Ganti Penghuni'}
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- MODAL 3: Kosongkan Rumah -->
{#if showKosongkanModal && kosongkanTarget}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingKosongkan) showKosongkanModal = false;
    }}
  >
    <div class="ap-modal-card" role="dialog" aria-modal="true" aria-label="Kosongkan Rumah">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon amber" style="width: 36px; height: 36px;">
            <i class="fa-solid fa-house-circle-xmark"></i>
          </span>
          <div>
            <h5 class="fw-bold font-display mb-0">Kosongkan Rumah</h5>
            <small class="text-ink-muted">
              Rumah <b class="text-ink">{kosongkanTarget.nomor_rumah}</b>
              {#if kosongkanTarget.blok}&bull; Blok {kosongkanTarget.blok}{/if}
            </small>
          </div>
        </div>
        <button
          type="button"
          class="btn-icon-sm"
          aria-label="Tutup"
          disabled={savingKosongkan}
          onclick={() => (showKosongkanModal = false)}
        >
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <form onsubmit={handleSubmitKosongkan}>
        <div class="ap-modal-body">
          <div
            class="ap-well p-3 mb-3 d-flex align-items-start gap-2 small"
            style="border-left: 3px solid var(--rose);"
          >
            <i class="fa-solid fa-triangle-exclamation mt-1" style="color: var(--rose);"></i>
            <div>
              Penghuni aktif
              <b class="text-ink">{kosongkanTarget.nama_kepala_keluarga || 'saat ini'}</b> akan diarsipkan ke
              status <span class="ap-badge ap-badge-warning">Pindah</span>, dan status rumah
              <b class="text-ink">{kosongkanTarget.nomor_rumah}</b> akan diubah menjadi
              <span class="ap-badge ap-badge-warning">Kosong</span>.
            </div>
          </div>

          <div class="mb-3">
            <label class="form-label small fw-semibold" for="kTanggalKeluar">Tanggal Keluar</label>
            <input
              id="kTanggalKeluar"
              type="date"
              class="form-control tabular-nums"
              bind:value={kosongkanForm.tanggal_keluar}
              required
            />
          </div>

          <div class="mb-1">
            <label class="form-label small fw-semibold" for="kAlasan">Alasan / Keterangan (Opsional)</label>
            <textarea
              id="kAlasan"
              rows="2"
              class="form-control"
              maxlength="200"
              placeholder="Mis. Masa kontrak berakhir / pindah domisili"
              bind:value={kosongkanForm.alasan}
            ></textarea>
          </div>
        </div>

        <div class="ap-modal-footer">
          <button
            type="button"
            class="btn btn-surface"
            disabled={savingKosongkan}
            onclick={() => (showKosongkanModal = false)}
          >
            Batal
          </button>
          <button type="submit" class="btn btn-danger px-4" disabled={savingKosongkan}>
            {#if savingKosongkan}
              <i class="fa-solid fa-spinner fa-spin me-1"></i> Memproses...
            {:else}
              Ya, Kosongkan Rumah
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- MODAL 4: Riwayat Penghuni -->
{#if showRiwayatModal && riwayatTarget}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) showRiwayatModal = false;
    }}
  >
    <div class="ap-modal-card" style="max-width: 640px;" role="dialog" aria-modal="true" aria-label="Riwayat Penghuni">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <span class="ap-kpi-icon accent" style="width: 36px; height: 36px;">
            <i class="fa-solid fa-clock-rotate-left"></i>
          </span>
          <div>
            <h5 class="fw-bold font-display mb-0">Riwayat Penghuni</h5>
            <small class="text-ink-muted">
              Rumah <b class="text-ink">{riwayatData.properti?.nomor_rumah || riwayatTarget.nomor_rumah}</b>
              {#if riwayatData.properti?.blok || riwayatTarget.blok}
                &bull; Blok {riwayatData.properti?.blok || riwayatTarget.blok}
              {/if}
            </small>
          </div>
        </div>
        <button
          type="button"
          class="btn-icon-sm"
          aria-label="Tutup"
          onclick={() => (showRiwayatModal = false)}
        >
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div class="ap-modal-body">
        {#if loadingRiwayat}
          <div class="text-center py-5 text-ink-muted">
            <i class="fa-solid fa-spinner fa-spin fa-lg mb-2 d-block text-accent"></i>
            <span class="small">Memuat riwayat penghuni...</span>
          </div>
        {:else if riwayatError}
          <div class="ap-well p-4 text-center">
            <i class="fa-solid fa-circle-exclamation fa-lg mb-2 d-block" style="color: var(--rose);"></i>
            <div class="small text-ink-secondary mb-3">{riwayatError}</div>
            <button type="button" class="btn btn-sm btn-soft-accent" onclick={() => loadRiwayat(riwayatTarget)}>
              <i class="fa-solid fa-rotate-right me-1"></i> Coba Lagi
            </button>
          </div>
        {:else if riwayatData.riwayat.length === 0}
          <div class="ap-well p-4 text-center text-ink-muted small">
            <i class="fa-regular fa-calendar-xmark fa-lg d-block mb-2"></i>
            Belum ada riwayat penghuni tercatat untuk rumah ini.
          </div>
        {:else}
          <div class="d-flex flex-column gap-3">
            {#each riwayatData.riwayat as item (item.penghuni_properti_id)}
              <div
                class="ap-well p-3"
                style="border-left: 3px solid {item.aktif ? 'var(--emerald)' : 'var(--border)'};"
              >
                <div class="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-2">
                  <div>
                    <div class="fw-bold text-ink d-flex flex-wrap align-items-center gap-2">
                      <span>{item.nama_kepala_keluarga || 'Tanpa Nama'}</span>
                      {#if item.id_warga}
                        <span class="small fw-normal text-ink-muted tabular-nums">({item.id_warga})</span>
                      {/if}
                    </div>
                    <div class="small text-ink-muted tabular-nums mt-1">
                      <i class="fa-regular fa-calendar me-1"></i>
                      {formatTanggal(item.tanggal_mulai)} &ndash;
                      {item.aktif ? 'Sekarang' : formatTanggal(item.tanggal_selesai)}
                    </div>
                  </div>
                  <div class="d-flex flex-wrap gap-1">
                    <span class="ap-badge {item.aktif ? 'ap-badge-success' : 'ap-badge-neutral'}">
                      {item.aktif ? 'Aktif' : 'Selesai'}
                    </span>
                    <span class="ap-badge {getHubunganBadgeClass(item.jenis_hubungan)}">
                      {getHubunganLabel(item.jenis_hubungan)}
                    </span>
                    {#if item.status_warga}
                      <span class="ap-badge {getStatusWargaBadgeClass(item.status_warga)}">
                        {item.status_warga}
                      </span>
                    {/if}
                  </div>
                </div>

                <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 small">
                  <div class="text-ink-secondary tabular-nums">
                    <span class="fw-semibold text-ink">{Number(item.jumlah_jiwa ?? 0)} jiwa</span>
                    <span class="text-ink-muted ms-1">
                      (P:{toNonNegInt(item.pria)} / W:{toNonNegInt(item.wanita)} / AL:{toNonNegInt(item.anak_l)} / AP:{toNonNegInt(item.anak_p)})
                    </span>
                  </div>
                  {#if cleanOptional(item.no_hp)}
                    <span class="text-ink-muted tabular-nums">
                      <i class="fa-solid fa-phone fa-xs me-1"></i>{item.no_hp}
                    </span>
                  {/if}
                </div>

                {#if cleanOptional(item.catatan_kependudukan)}
                  <div class="small text-ink-muted mt-2 pt-2 border-top" style="border-color: var(--border-subtle) !important;">
                    {item.catatan_kependudukan}
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      </div>

      <div class="ap-modal-footer">
        <button type="button" class="btn btn-surface" onclick={() => (showRiwayatModal = false)}>
          Tutup
        </button>
      </div>
    </div>
  </div>
{/if}
