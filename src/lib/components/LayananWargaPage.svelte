<script>
  import { appState, saveState, showToast } from '../store.svelte.js';

  let tab = $state('surat');

  function updateStatus(list, id, newStatus, label) {
    const item = list.find((x) => x.id_tiket === id);
    if (item) {
      item.status = newStatus;
      saveState();
      showToast(`Tiket ${id} (${label}) ditandai ${newStatus}.`, 'success');
    }
  }
</script>

<!-- Pill Tabs -->
<div class="mb-4">
  <div class="ap-tabs">
    <button type="button" class="ap-tab-btn" class:active={tab === 'surat'} onclick={() => (tab = 'surat')}>
      <i class="fa-regular fa-file-lines"></i>
      <span>Permohonan Surat</span>
      <span class="ap-tab-count tabular-nums">{appState.permohonanSurat.length}</span>
    </button>
    <button type="button" class="ap-tab-btn" class:active={tab === 'aduan'} onclick={() => (tab = 'aduan')}>
      <i class="fa-solid fa-bullhorn"></i>
      <span>Pengaduan & Saran</span>
      <span class="ap-tab-count tabular-nums">{appState.pengaduanSaran.length}</span>
    </button>
  </div>
</div>

{#if tab === 'surat'}
  <div class="ap-table-wrap">
    <div class="table-responsive">
      <table class="table ap-table table-hover">
        <thead>
          <tr>
            <th>Tiket</th>
            <th>Pemohon</th>
            <th>Keperluan</th>
            <th>Status</th>
            <th class="text-end">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {#each appState.permohonanSurat as s (s.id_tiket)}
            <tr>
              <td class="small fw-bold text-accent tabular-nums">{s.id_tiket}</td>
              <td>
                <div class="fw-semibold text-ink">{s.nama_pemohon}</div>
                <small class="text-ink-muted tabular-nums">{s.nik_no_rumah}</small>
              </td>
              <td class="text-ink-secondary">{s.jenis_layanan}</td>
              <td>
                <span class="ap-badge {s.status === 'Selesai' ? 'ap-badge-success' : 'ap-badge-warning'}">
                  {s.status}
                </span>
              </td>
              <td class="text-end">
                {#if s.status !== 'Selesai'}
                  <button
                    type="button"
                    class="btn btn-sm btn-soft-accent px-3"
                    onclick={() => updateStatus(appState.permohonanSurat, s.id_tiket, 'Selesai', s.nama_pemohon)}
                  >
                    <i class="fa-solid fa-check me-1"></i> Tandai Selesai
                  </button>
                {:else}
                  <span class="small text-success fw-medium">
                    <i class="fa-solid fa-circle-check me-1"></i>Tuntas
                  </span>
                {/if}
              </td>
            </tr>
          {:else}
            <tr>
              <td colspan="5" class="text-center py-5 text-ink-muted small">Belum ada permohonan surat masuk.</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
{:else}
  <div class="ap-table-wrap">
    <div class="table-responsive">
      <table class="table ap-table table-hover">
        <thead>
          <tr>
            <th>Tiket</th>
            <th>Pengadu</th>
            <th>Lokasi & Detail</th>
            <th>Status</th>
            <th class="text-end">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {#each appState.pengaduanSaran as a (a.id_tiket)}
            <tr>
              <td class="small fw-bold text-accent tabular-nums">{a.id_tiket}</td>
              <td>
                <div class="fw-semibold text-ink">{a.nama_pengadu}</div>
                <small class="text-ink-muted tabular-nums">{a.no_wa || '-'}</small>
              </td>
              <td>
                <div class="fw-semibold small text-ink">{a.lokasi_kejadian}</div>
                <small class="text-ink-secondary">{a.detail_pengaduan}</small>
              </td>
              <td>
                <span class="ap-badge {a.status === 'Selesai' ? 'ap-badge-success' : 'ap-badge-danger'}">
                  {a.status}
                </span>
              </td>
              <td class="text-end">
                {#if a.status !== 'Selesai'}
                  <button
                    type="button"
                    class="btn btn-sm btn-soft-accent px-3"
                    onclick={() => updateStatus(appState.pengaduanSaran, a.id_tiket, 'Selesai', a.nama_pengadu)}
                  >
                    <i class="fa-solid fa-check me-1"></i> Selesaikan
                  </button>
                {:else}
                  <span class="small text-success fw-medium">
                    <i class="fa-solid fa-circle-check me-1"></i>Tuntas
                  </span>
                {/if}
              </td>
            </tr>
          {:else}
            <tr>
              <td colspan="5" class="text-center py-5 text-ink-muted small">Belum ada pengaduan atau saran masuk.</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
{/if}
