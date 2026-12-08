<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import Button from '$lib/Button.svelte';
	import Offline from '$lib/Offline.svelte';

	const lost = $derived(page.error?.message === 'No signal');
</script>

<svelte:head><title>{lost ? 'No signal' : page.status === 404 ? 'Not found' : 'Something went wrong'}</title></svelte:head>

<section class="mx-auto flex max-w-[430px] flex-col gap-2 px-4 pt-[calc(env(safe-area-inset-top)+4rem)]">
	{#if lost}
		<Offline what="this page" onretry={() => goto(page.url, { invalidateAll: true })} />
	{:else}
		<h1 class="page-title">
			{page.status === 404 ? 'Not found' : 'Something went wrong'}
		</h1>
		<p class="text-[15px] font-semibold text-ink-2">
			{page.status === 404 ? 'That page does not exist, or it is not yours.' : page.error?.message}
		</p>
		<div class="mt-4"><Button variant="secondary" href="/">Home</Button></div>
	{/if}
</section>
