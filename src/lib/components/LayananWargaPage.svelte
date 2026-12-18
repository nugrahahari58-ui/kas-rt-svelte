<script>
  import { appState, saveState } from '../store.svelte.js';

  let tab = $state('surat');

  function updateStatus(list, id, newStatus) {
    const item = list.find((x) => x.id_tiket === id);
    if (item) {
      item.status = newStatus;
      saveState();
    }
  }
</script>

<ul class="nav nav-pills gap-2 mb-4">
  <li class="nav-item">
    <button class="nav-link {tab === 'surat' ? 'active' : 'bg-white border'}" onclick={() => (tab = 'surat')}>
      📄 Permohonan Surat ({appState.permohonanSurat.length})
    </button>
  </li>
  <li class="nav-item">
    <button class="nav-link {tab === 'aduan' ? 'active' : 'bg-white border'}" onclick={() => (tab = 'aduan')}>
      📢 Pengaduan & Saran ({appState.pengaduanSaran.length})
    </button>
  </li>
</ul>

{#if tab === 'surat'}
  <div class="table-responsive bg-white rounded-3 shadow-sm">
    <table class="table align-middle mb-0">
      <thead class="table-light">
        <tr>
          <th>Tiket</th>
          <th>Pemohon</th>
          <th>Keperluan</th>
          <th>Status</th>
          <th>Aksi</th>
        </tr>
      </thead>
      <tbody>
        {#each appState.permohonanSurat as s}
          <tr>
            <td class="small fw-bold">{s.id_tiket}</td>
            <td>{s.nama_pemohon}<br /><small class="text-muted">{s.nik_no_rumah}</small></td>
            <td>{s.jenis_layanan}</td>
            <td><span class="badge {s.status === 'Selesai' ? 'bg-success' : 'bg-warning text-dark'}">{s.status}</span></td>
            <td>
              <button class="btn btn-sm btn-outline-success" onclick={() => updateStatus(appState.permohonanSurat, s.id_tiket, 'Selesai')}>
                Tandai Selesai
              </button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{:else}
  <div class="table-responsive bg-white rounded-3 shadow-sm">
    <table class="table align-middle mb-0">
      <thead class="table-light">
        <tr>
          <th>Tiket</th>
          <th>Pengadu</th>
          <th>Lokasi & Detail</th>
          <th>Status</th>
          <th>Aksi</th>
        </tr>
      </thead>
      <tbody>
        {#each appState.pengaduanSaran as a}
          <tr>
            <td class="small fw-bold">{a.id_tiket}</td>
            <td>{a.nama_pengadu}</td>
            <td><b>{a.lokasi_kejadian}</b><br /><small class="text-muted">{a.detail_pengaduan}</small></td>
            <td><span class="badge {a.status === 'Selesai' ? 'bg-success' : 'bg-danger'}">{a.status}</span></td>
            <td>
              <button class="btn btn-sm btn-outline-success" onclick={() => updateStatus(appState.pengaduanSaran, a.id_tiket, 'Selesai')}>
                Selesaikan
              </button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}
