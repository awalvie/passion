import { error } from '@sveltejs/kit';
import { listRuns } from '$lib/api';
import { loadJournal } from '$lib/journal';

// The page shows the entry's week, so it loads the whole journal and finds
// the entry in it.
export async function load({ params }) {
	const [journal, runs] = await Promise.all([loadJournal(), listRuns()]);
	const entry = journal.entries.find((e) => e.id === params.id);
	if (!entry) error(404, 'Not found');
	return { entry, journal, runs };
}
