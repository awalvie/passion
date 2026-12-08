<script lang="ts">
	import type { Snippet } from 'svelte';

	// flush: the page sets its own gutters, as a list beside a pane does.
	// bottom={false}: a page with its own bar stuck to the bottom, so no tab bar to clear.
	let {
		narrow = false,
		flush = false,
		bottom = true,
		class: extra = '',
		children
	}: { narrow?: boolean; flush?: boolean; bottom?: boolean; class?: string; children: Snippet } = $props();
</script>

<div
	class="mx-auto w-full {narrow ? 'max-w-[1104px]' : 'max-w-[1280px]'} {flush ? '' : 'px-4 lg:px-8'} {bottom
		? 'pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-8'
		: ''} {extra}"
>
	{@render children()}
</div>
