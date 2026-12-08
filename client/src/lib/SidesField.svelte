<script lang="ts">
	import Segmented from './Segmented.svelte';
	import { sidesLabels, type Sides } from './exercise';

	let {
		sides = $bindable(),
		switchSeconds = $bindable(),
		timed,
		id
	}: { sides: Sides; switchSeconds: number | null; timed: boolean; id: string } = $props();

	const modes = $derived((['none', 'sequential', ...(timed ? ['alternate'] : [])] as Sides[]).map((m) => ({
		label: sidesLabels[m],
		on: sides === m,
		onclick: () => (sides = m)
	})));
	const hint = $derived(
		sides === 'sequential'
			? 'Sets and reps are for each side. Left first, then right.'
			: sides === 'alternate'
				? 'Left and right reps take turns. One side rests while the other hangs.'
				: 'One set of numbers, for one side or both.'
	);
</script>

<div>
	<span class="block text-xs font-semibold text-ink-2">Sides</span>
	<div class="mt-1.5">
		<Segmented label="Sides" items={modes} />
	</div>
	<p class="mt-1 mb-0 text-xs font-semibold text-ink-2">{hint}</p>
	{#if timed && sides !== 'none'}
		<label class="mt-2.5 block text-xs font-semibold text-ink-2" for="{id}-switch">Switch time (s)</label>
		<input
			id="{id}-switch"
			type="number"
			min="0"
			step="1"
			class="mt-1.5 min-h-11 input py-2 text-center placeholder:font-normal placeholder:text-ink-3"
			placeholder={sides === 'alternate' ? '0' : 'Uses rep rest'}
			bind:value={switchSeconds}
			onchange={() => (switchSeconds = switchSeconds == null || switchSeconds < 0 ? null : Math.floor(switchSeconds))}
		/>
	{/if}
</div>
