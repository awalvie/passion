<script lang="ts">
	import Page from '$lib/Page.svelte';
	import NavBar from '$lib/NavBar.svelte';
	import Pill from '$lib/Pill.svelte';
	import RunView from '$lib/RunView.svelte';

	let { data } = $props();

	const run = $derived(data.run);
</script>

<svelte:head><title>{run.name}</title></svelte:head>

<NavBar back={{ href: '/history', label: 'History' }}>
	{#snippet actions()}
		<Pill href="/run/{run.id}">Edit</Pill>
	{/snippet}
</NavBar>

<Page class="pt-2">
	<RunView {run} exerciseHref={(s) => `/history/exercise/${s.exercise}?from=/history/${run.id}&name=${encodeURIComponent(s.name)}`} />
</Page>
