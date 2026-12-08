import { listRuns } from '$lib/api';
import { isStale } from '$lib/run';
import { storedRuns } from '$lib/runState.svelte';

// Reading url makes this run on every tab change, so the live bar goes as soon
// as a session ends. It asks only for the open runs. With no signal, it offers
// the run this phone holds, and openRuns is null. A run left open from an
// earlier day is stale, not live.
export async function load({ url }) {
	void url.pathname;
	const openRuns = await listRuns({ finished: false });
	const open = (openRuns ?? storedRuns())
		.filter((r) => r.finished_at === null)
		.sort((a, b) => b.started_at.localeCompare(a.started_at));
	const stale = open.filter((r) => isStale(r));
	return { live: open.find((r) => !stale.includes(r)) ?? null, stale, openRuns };
}
