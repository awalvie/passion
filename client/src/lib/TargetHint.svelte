<script lang="ts">
	import { request } from './api';
	import { loadExercises, sideCount } from './exercise';
	import { loadToday } from './plan';
	import type { SideLoad } from './sideLoad';
	import { maxFor, noBodyweightText, noMaxText, targetLoad, targetText, type MaxResult, type TestSet } from './tests';

	// The load a step hangs with: its share of the newest max hang test with
	// the same arms. It says nothing while the tests load or if they fail, and
	// hands the player the load to start with.
	let {
		step,
		bodyweight,
		target = $bindable(null)
	}: { step: { sides: 'none' | 'sequential' | 'alternate'; target_pct: number | null }; bodyweight: number | null; target?: SideLoad | null } = $props();

	let max = $state<MaxResult | null>(null);
	const twoSided = $derived(sideCount(step) === 2);

	$effect(() => {
		const two = twoSided;
		let current = true;
		max = null;
		(async () => {
			const day = await loadToday();
			const [{ sets }, exercises] = await Promise.all([
				request<{ sets: TestSet[] }>('GET', `/api/v1/sets?from=2000-01-01&to=${day}&test=true`),
				loadExercises()
			]);
			const sided = new Set(exercises.filter((e) => e.sides !== 'none').map((e) => e.id));
			if (current) max = maxFor(sets, (id) => sided.has(id), two);
		})().catch(() => {});
		return () => (current = false);
	});

	const found = $derived(max?.state === 'ok' && step.target_pct ? targetLoad(max, step.target_pct, bodyweight) : null);
	const hint = $derived(found ? targetText(found) : max?.state === 'none' ? noMaxText(twoSided) : max?.state === 'noweight' ? noBodyweightText : '');

	$effect(() => {
		target = found ? (found.b ? { weight: found.a.added, right: found.b.added } : { weight: found.a.added }) : null;
		return () => (target = null);
	});
</script>

{#if hint}<p class="px-6 text-center text-xs font-semibold text-(--fg2)">{hint}</p>{/if}
