<script lang="ts">
	import { notice } from '$lib/notice.svelte';
	import Toast from '$lib/Toast.svelte';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import PullRefresh from '$lib/PullRefresh.svelte';
	import TabBar from '$lib/TabBar.svelte';

	let { data, children } = $props();

	// Creating a cycle is a task with its own bottom button, so it hides the
	// tabs and the mini player.
	const task = $derived(page.url.pathname === '/plan/cycles/new');
	const live = $derived(data.live);

	// Back after a while away, the app fetches its pages again.
	$effect(() => {
		let away = 0;
		const back = () => {
			if (document.hidden) away = Date.now();
			else if (away && Date.now() - away > 2 * 60_000) void invalidateAll();
		};
		document.addEventListener('visibilitychange', back);
		return () => document.removeEventListener('visibilitychange', back);
	});
</script>

<PullRefresh />

<!-- A page's bottom padding comes from Page; a live session adds room for its
     mini player here. --above-bar is where a bar stuck to the bottom of a page, or a toast, sits
     clear of the tab bar and the open session's mini player. A wide screen
     has the rail on the left instead. -->
<div
	class="{task
		? '[--above-bar:calc(1rem+env(safe-area-inset-bottom))]'
		: live
			? 'pb-[4.25rem] [--above-bar:calc(9rem+env(safe-area-inset-bottom))] md:pb-0'
			: '[--above-bar:calc(4.75rem+env(safe-area-inset-bottom))]'} md:[--above-bar:calc(1rem+env(safe-area-inset-bottom))]"
>
	{@render children()}
	<Toast bind:message={notice.text} duration={2000} />
</div>

{#if !task}
	<TabBar {live} />
{/if}
