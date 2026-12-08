<script lang="ts">
	let { value = $bindable(), id }: { value: number | null; id: string } = $props();
</script>

<div>
	<label class="block text-xs font-semibold text-ink-2" for="{id}-target">Target (% of max)</label>
	<input id="{id}-target" type="number" min="1" max="150" step="1" class="mt-1.5 min-h-11 input py-2" bind:value />
	<p class="mt-1.5 text-xs font-semibold text-ink-2">Uses your newest max hang test with the same arms.</p>
</div>
