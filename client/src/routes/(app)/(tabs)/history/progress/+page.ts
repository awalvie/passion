import { request } from '$lib/api';
import { addDays } from '$lib/dates';
import { loadExercises } from '$lib/exercise';
import { loadGrades } from '$lib/grades';
import { loadToday, type Cycle } from '$lib/plan';
import { readSpan, trendWeeks, type DatedClimb, type DatedSet } from '$lib/progress';
import type { ProgressLoad } from '$lib/progressView';
import type { RunSummary } from '$lib/run';

export async function load({ url }): Promise<ProgressLoad> {
	const [today, { cycles }, { runs }] = await Promise.all([
		loadToday(),
		request<{ cycles: Cycle[] }>('GET', '/api/v1/cycles'),
		request<{ runs: RunSummary[] }>('GET', '/api/v1/runs')
	]);
	const finished = runs.filter((r) => r.finished_at !== null);
	const first = finished.reduce((d, r) => (r.local_date < d ? r.local_date : d), today);
	const span = readSpan(url.searchParams.get('range'), today, cycles, first);
	const to = span.to < today ? span.to : today;
	const weeks = trendWeeks(today);
	const [{ climbs }, { sets }, { grades }, { climbs: recent }, { climbs: earlier }, exercises] = await Promise.all([
		request<{ climbs: DatedClimb[] }>('GET', `/api/v1/climbs?from=${span.from}&to=${to}`),
		request<{ sets: DatedSet[] }>('GET', `/api/v1/sets?from=${span.from}&to=${to}`),
		loadGrades(),
		request<{ climbs: DatedClimb[] }>('GET', `/api/v1/climbs?from=${weeks[0].from}&to=${weeks[7].to}`),
		request<{ climbs: DatedClimb[] }>('GET', `/api/v1/climbs?from=${addDays(span.from, -56)}&to=${addDays(span.from, -1)}`),
		loadExercises()
	]);
	return { today, first, span, cycles, finished, climbs, sets, recent, earlier, sides: Object.fromEntries(exercises.map((e) => [e.id, e.sides])), scales: grades.scales };
}
