<script>
  import { goto } from '$app/navigation';
  import { login, setAuthToken } from '../api.js';
  import { appState, refreshAdminData, showToast } from '../store.svelte.js';

  let username = $state('');
  let password = $state('');
  let showPass = $state(false);
  let errorMsg = $state('');
  let submitting = $state(false);

  async function handleLogin(e) {
    e.preventDefault();
    if (submitting) return;
    errorMsg = '';
    submitting = true;
    try {
      const res = await login(username.trim(), password);
      setAuthToken(res.token);
      appState.user = res.user;
      await refreshAdminData();
      appState.isLoggedIn = true;
      appState.showLoginModal = false;
      password = '';
      showToast(`Selamat datang kembali, ${res.user.fullname}!`, 'success');
      await goto('/dashboard');
    } catch (err) {
      errorMsg = err?.message || 'Username atau password salah.';
    } finally {
      submitting = false;
    }
  }
</script>

{#if appState.showLoginModal}
  <div
    class="ap-modal-backdrop"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) appState.showLoginModal = false;
    }}
  >
    <div class="ap-modal-card" style="max-width: 430px;" role="dialog" aria-modal="true" aria-label="Login Pengurus">
      <div class="ap-modal-header">
        <div class="d-flex align-items-center gap-2">
          <div class="ap-brand-mark" style="width: 36px; height: 36px; font-size: 0.9rem;">
            <i class="fa-solid fa-shield-halved"></i>
          </div>
          <div>
            <h5 class="fw-bold font-display mb-0">Login Pengurus</h5>
            <small class="text-ink-muted">{appState.settings.rt_name}</small>
          </div>
        </div>
        <button
          type="button"
          class="btn-icon-sm"
          aria-label="Tutup Login"
          onclick={() => (appState.showLoginModal = false)}
        >
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <form onsubmit={handleLogin}>
        <div class="ap-modal-body">
          <p class="text-ink-secondary small mb-3">
            Masuk menggunakan akun pengurus RT/RW untuk mengelola kas, data warga, dan layanan.
          </p>

          {#if errorMsg}
            <div class="alert alert-danger py-2 px-3 small d-flex align-items-center gap-2 rounded-3 mb-3">
              <i class="fa-solid fa-circle-exclamation"></i>
              <span>{errorMsg}</span>
            </div>
          {/if}

          <div class="mb-3">
            <label class="form-label small fw-semibold text-ink" for="loginUser">Username</label>
            <div class="input-icon-wrap">
              <i class="fa-regular fa-user"></i>
              <input id="loginUser" type="text" class="form-control py-2" bind:value={username} required />
            </div>
          </div>

          <div class="mb-1">
            <label class="form-label small fw-semibold text-ink" for="loginPass">Password</label>
            <div class="input-icon-wrap position-relative">
              <i class="fa-solid fa-lock"></i>
              <input
                id="loginPass"
                type={showPass ? 'text' : 'password'}
                class="form-control py-2 pe-5"
                bind:value={password}
                disabled={submitting}
                required
              />
              <button
                type="button"
                class="btn btn-link position-absolute end-0 top-50 translate-middle-y text-ink-muted text-decoration-none px-3"
                aria-label={showPass ? 'Sembunyikan password' : 'Lihat password'}
                onclick={() => (showPass = !showPass)}
              >
                <i class="fa-regular {showPass ? 'fa-eye-slash' : 'fa-eye'}"></i>
              </button>
            </div>
          </div>
        </div>

        <div class="ap-modal-footer">
          <button
            type="button"
            class="btn btn-surface px-3"
            disabled={submitting}
            onclick={() => (appState.showLoginModal = false)}
          >
            Batal
          </button>
          <button type="submit" class="btn btn-primary px-4" disabled={submitting}>
            {#if submitting}
              <i class="fa-solid fa-spinner fa-spin me-1"></i> Memproses...
            {:else}
              <i class="fa-solid fa-right-to-bracket me-1"></i> Masuk Panel
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}
