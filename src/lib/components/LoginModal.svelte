<script>
  import { appState } from '../store.svelte.js';

  let username = $state('admin');
  let password = $state('bismillah');
  let errorMsg = $state('');

  function handleLogin(e) {
    e.preventDefault();
    if ((username === 'admin' || username === 'staff') && password === 'bismillah') {
      appState.user = {
        username,
        fullname: username === 'admin' ? 'Super Admin' : 'Staff RT',
        role: username === 'admin' ? 'Admin' : 'Staff'
      };
      appState.isLoggedIn = true;
      appState.showLoginModal = false;
      errorMsg = '';
    } else {
      errorMsg = 'Username atau password salah! (Demo: admin / bismillah)';
    }
  }
</script>

{#if appState.showLoginModal}
  <div class="modal d-block" tabindex="-1" style="background: rgba(15, 23, 42, 0.55); backdrop-filter: blur(2px);">
    <div class="modal-dialog modal-dialog-centered" style="max-width: 420px;">
      <div class="modal-content border-0 rounded-4 shadow-lg p-4">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <h4 class="fw-bold mb-0">🔐 Login Pengurus</h4>
          <button type="button" class="btn-close" aria-label="Close" onclick={() => (appState.showLoginModal = false)}></button>
        </div>
        <p class="text-muted small mb-4">Gunakan akun admin RT/RW untuk masuk ke panel manajemen.</p>

        {#if errorMsg}
          <div class="alert alert-danger py-2 small">{errorMsg}</div>
        {/if}

        <form onsubmit={handleLogin}>
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="loginUser">Username</label>
            <input id="loginUser" type="text" class="form-control bg-light border-0 py-2" bind:value={username} required />
          </div>
          <div class="mb-3">
            <label class="form-label small fw-semibold" for="loginPass">Password</label>
            <input id="loginPass" type="password" class="form-control bg-light border-0 py-2" bind:value={password} required />
          </div>
          <div class="alert alert-info py-2 px-3 small">
            <i class="fa-solid fa-circle-info me-1"></i> Demo: user <b>admin</b>, password <b>bismillah</b>
          </div>
          <div class="d-flex justify-content-end gap-2 mt-4">
            <button type="button" class="btn btn-outline-secondary" onclick={() => (appState.showLoginModal = false)}>Batal</button>
            <button type="submit" class="btn btn-primary px-4">Masuk</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}
