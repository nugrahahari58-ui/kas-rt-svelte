<script>
  import '../app.css';
  import { initApp } from '$lib/store.svelte.js';
  import UiFeedback from '$lib/components/UiFeedback.svelte';

  let { children } = $props();

  let bootInitialized = false;
  $effect(() => {
    if (!bootInitialized) {
      bootInitialized = true;
      initApp();
    }
  });
</script>

{@render children()}
<UiFeedback />
