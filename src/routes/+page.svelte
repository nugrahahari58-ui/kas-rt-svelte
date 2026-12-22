<script>
  import { goto } from '$app/navigation';
  import { appState, initApp } from '$lib/store.svelte.js';
  import LandingPage from '$lib/components/LandingPage.svelte';
  import LoginModal from '$lib/components/LoginModal.svelte';

  $effect(() => {
    if (!appState.loading && appState.isLoggedIn) {
      goto('/dashboard', { replaceState: true });
    }
  });
</script>

{#if appState.loading || appState.isLoggedIn}
  <div class="d-flex flex-column align-items-center justify-content-center min-vh-100 p-4 text-center">
    <div class="ap-brand-mark mb-3" style="width: 52px; height: 52px; font-size: 1.25rem;">
      <i class="fa-solid fa-spinner fa-spin"></i>
    </div>
    <h6 class="fw-bold font-display text-ink mb-1">Menghubungkan ke Database...</h6>
    <small class="text-ink-muted">Memuat data langsung dari server PostgreSQL</small>
  </div>
{:else}
  {#if appState.dbError}
    <div class="bg-danger text-white py-2 px-3 small">
      <div class="container d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div class="d-flex align-items-center gap-2">
          <i class="fa-solid fa-triangle-exclamation"></i>
          <span><strong>Koneksi Database Terputus:</strong> {appState.dbError}</span>
        </div>
        <button type="button" class="btn btn-light btn-sm fw-semibold px-3" onclick={() => initApp()}>
          <i class="fa-solid fa-rotate-right me-1"></i> Coba Lagi
        </button>
      </div>
    </div>
  {/if}
  <LandingPage />
  <LoginModal />
{/if}
