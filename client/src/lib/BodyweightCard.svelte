<script lang="ts">
	import { request } from './api';
	import { stepsOf, type RunSummary } from './run';
	import { openRun } from './runState.svelte';
	import { lastBodyweight } from './tests';

	// The last weight is only a hint: it is saved when the person types or taps it.
	const run = $derived(openRun.run!);
	const asks = $derived(stepsOf(run).some((s) => s.test === 'load' || s.target_pct != null));

	let last = $state<number | null>(null);
	$effect(() => {
		if (!asks) return;
		request<{ runs: RunSummary[] }>('GET', '/api/v1/runs')
			.then(({ runs }) => (last = lastBodyweight(runs.filter((r) => r.id !== run.id))))
			.catch(() => {});
	});

	function save(e: Event) {
		const text = (e.currentTarget as HTMLInputElement).value.trim().replace(',', '.');
		const kg = text === '' ? null : Number(text);
		if (kg !== null && !(kg >= 20 && kg <= 400)) return;
		if (kg !== run.bodyweight_kg) openRun.setBodyweight(kg);
	}
</script>

{#if asks}
	<section class="mt-2.5 rounded-3xl bg-(--glass) p-[18px]">
		<label for="run-bodyweight" class="block font-[family-name:var(--font-digits)] text-sm font-bold tracking-[0.1em] text-(--fg2)">BODY WEIGHT</label>
		<div class="mt-3 flex items-center gap-2.5">
			<input
				id="run-bodyweight"
				class="input"
				type="text"
				inputmode="decimal"
				autocomplete="off"
				placeholder={last === null ? 'kg' : `${last} kg`}
				value={run.bodyweight_kg ?? ''}
				onchange={save}
			/>
			{#if last !== null && run.bodyweight_kg === null}
				<button type="button" class="min-h-12 shrink-0 rounded-full bg-(--glass) px-4 text-[15px] font-bold active:opacity-80" onclick={() => openRun.setBodyweight(last)}>Use {last}</button>
			{/if}
		</div>
		<p class="mt-2 text-xs font-semibold text-ink-2">Tests show as a share of this. Kept with this session.</p>
	</section>
{/if}
