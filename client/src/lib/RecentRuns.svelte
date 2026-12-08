<script lang="ts">
	import { request } from './api';
	import ExerciseHistory from './ExerciseHistory.svelte';
	import { loadGrades, type Scale } from './grades';
	import Icon from './Icon.svelte';
	import Offline from './Offline.svelte';
	import Pill from './Pill.svelte';
	import Section from './Section.svelte';
	import type { HistorySession } from './run';

	// An exercise's last three sessions, so its plan can be changed beside what
	// was done. History opens in a new tab, as the builder holds unsaved work.
	let { exercise, sides }: { exercise: string; sides: number } = $props();

	let found = $state<{ sessions: HistorySession[]; scales: Scale[] } | null>(null);
	let failed = $state(false);

	function load() {
		failed = false;
		Promise.all([request<{ sessions: HistorySession[] }>('GET', `/api/v1/exercises/${exercise}/history`), loadGrades()]).then(
			([h, g]) => (found = { sessions: h.sessions, scales: g.grades.scales }),
			() => (failed = true)
		);
	}

	$effect(load);
</script>

<Section title="Last 3 sessions">
	{#snippet aside()}
		<Pill variant="well" href="/exercises/{exercise}" target="_blank" rel="noopener">
			History<Icon name="external" size="1rem" />
		</Pill>
	{/snippet}
	{#if found}
		<ExerciseHistory sessions={found.sessions} scales={found.scales} {sides} rows={3} chart={false} />
	{:else if failed}
		<Offline what="past sessions" onretry={load} />
	{:else}
		<p class="px-1 text-[15px] font-semibold text-ink-2">Loading…</p>
	{/if}
</Section>
