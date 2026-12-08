<script lang="ts">
	import type { Snippet } from 'svelte';
	import Pill from './Pill.svelte';

	let { title, text, onclear, children }: { title: string; text?: string; onclear?: () => void; children?: Snippet } = $props();
</script>

<section class="flex flex-col gap-3 rounded-3xl bg-surface p-[18px] shadow-card">
	<p class="text-xl font-bold tracking-tight">{title}</p>
	{#if text}<p class="text-[15px] font-semibold text-ink-2">{text}</p>{/if}
	{#if onclear}
		<Pill variant="well" class="self-start" onclick={onclear}>Clear</Pill>
	{/if}
	{@render children?.()}
</section>
