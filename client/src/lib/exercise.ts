import { forget, request } from './api';
import type { IconName } from './Icon.svelte';
import { plural } from './text';

// The shape of server/api/exercise.go's exerciseResponse.
export type Exercise = {
	id: string;
	shipped: boolean;
	// True when it comes from your private catalog, not one you made in the app.
	private: boolean;
	name: string;
	kind: Kind;
	notes: string | null;
	source: string | null;
	tags: string[];
	sets: number | null;
	reps: number | null;
	set_rest_seconds: number | null;
	rep_seconds: number | null;
	rep_rest_seconds: number | null;
	prep_seconds: number | null;
	duration_seconds: number | null;
	sides: Sides;
	// The pause in seconds when the hang changes sides, or null for the mode's default.
	side_switch_seconds: number | null;
	// Each rep's seconds when they differ, as 3, 6 then 9. reps matches its length.
	ladder: number[] | null;
	// What a test follows: the heaviest valid set (load) or the most reps in one set (reps). Null is not a test.
	test: TestMetric | null;
	// A timed exercise's share of the newest max hang test, as total load, to hang with. Null is no target.
	target_pct: number | null;
	media: Media[];
	retired_at: string | null;
};

export type TestMetric = 'load' | 'reps';

// How the two sides are timed: all the reps of one, then the other
// (sequential), or a rep on each in turn (alternate).
export type Sides = 'none' | 'sequential' | 'alternate';

export const sidesLabels: Record<Sides, string> = {
	none: 'Both arms',
	sequential: 'L then R',
	alternate: 'Alternate'
};

export function sideCount(e: { sides: Sides }): 1 | 2 {
	return e.sides === 'none' ? 1 : 2;
}

export type Media = { url: string | null; thumb_url: string | null };

export type Origin = 'builtin' | 'private' | 'yours';

// originOf says where a library exercise or session came from.
export function originOf(r: { shipped: boolean; private: boolean }): Origin {
	return r.shipped ? 'builtin' : r.private ? 'private' : 'yours';
}

// matches says whether a library exercise or session passes the Library's
// search and filters, as its lists keep them in the address.
export function matches(
	r: {
		name: string;
		shipped: boolean;
		private: boolean;
		source: string | null;
		tags: string[];
	},
	f: { q?: string; origin?: string; source?: string; tag?: string }
) {
	return (
		r.name.toLowerCase().includes((f.q ?? '').trim().toLowerCase()) &&
		(!f.origin || originOf(r) === f.origin) &&
		(!f.source || r.source === f.source) &&
		(!f.tag || r.tags.includes(f.tag))
	);
}

export type Kind = 'reps_and_sets' | 'timed_reps' | 'climbing' | 'open';

export type Count =
	'sets' | 'reps' | 'rep_seconds' | 'rep_rest_seconds' | 'set_rest_seconds' | 'prep_seconds' | 'duration_seconds';

export const countLabels: Record<Count, string> = {
	sets: 'Sets',
	reps: 'Reps',
	rep_seconds: 'Rep time (s)',
	rep_rest_seconds: 'Rep rest (s)',
	set_rest_seconds: 'Set rest (s)',
	prep_seconds: 'Prep time (s)',
	duration_seconds: 'Duration'
};

export const allCounts = Object.keys(countLabels) as Count[];

// counts are the numbers each player screen uses, in the order the form shows them.
export const kinds: {
	kind: Kind;
	label: string;
	icon: IconName;
	hint: string;
	counts: Count[];
}[] = [
	{
		kind: 'reps_and_sets',
		label: 'Reps & sets',
		icon: 'list-checks',
		hint: 'Track sets and reps. You move on to the next set by hand.',
		counts: ['sets', 'reps', 'set_rest_seconds']
	},
	{
		kind: 'timed_reps',
		label: 'Timed reps',
		icon: 'timer',
		hint: 'Each rep runs a countdown. Good for holds, stretches and timed intervals.',
		counts: ['sets', 'reps', 'rep_seconds', 'rep_rest_seconds', 'set_rest_seconds', 'prep_seconds']
	},
	{
		kind: 'climbing',
		label: 'Climbing',
		icon: 'mountain',
		hint: 'Log each climb with its grade and style.',
		counts: []
	},
	{
		kind: 'open',
		label: 'Open',
		icon: 'layers',
		hint: 'A stopwatch or countdown for an open block.',
		counts: ['duration_seconds']
	}
];

export function kindOf(kind: Kind) {
	return kinds.find((k) => k.kind === kind)!;
}

// setByLadder is true for a count a ladder sets, which no form shows. Only a
// timed step keeps its ladder.
export function setByLadder(e: Pick<Exercise, 'kind' | 'ladder'>, c: Count): boolean {
	return e.kind === 'timed_reps' && Boolean(e.ladder?.length) && (c === 'reps' || c === 'rep_seconds');
}

// A Draft is an exercise as the form holds it: text boxes hold strings, never null.
export type Draft = Pick<Exercise, 'name' | 'kind' | 'sides' | 'side_switch_seconds' | 'ladder' | 'test' | 'target_pct' | Count> & {
	notes: string;
	source: string;
	tags: string;
	media: { url: string; thumb_url: string }[];
};

export function toDraft(e?: Exercise): Draft {
	return {
		name: e?.name ?? '',
		kind: e?.kind ?? 'reps_and_sets',
		notes: e?.notes ?? '',
		source: e?.source ?? '',
		tags: e?.tags.join(', ') ?? '',
		sets: e?.sets ?? null,
		reps: e?.reps ?? null,
		rep_seconds: e?.rep_seconds ?? null,
		rep_rest_seconds: e?.rep_rest_seconds ?? null,
		set_rest_seconds: e?.set_rest_seconds ?? null,
		prep_seconds: e?.prep_seconds ?? null,
		duration_seconds: e?.duration_seconds ?? null,
		sides: e?.sides ?? 'none',
		side_switch_seconds: e?.side_switch_seconds ?? null,
		ladder: e?.ladder ?? null,
		test: e?.test ?? null,
		target_pct: e?.target_pct ?? null,
		// A new exercise starts with one empty row, as V1's form did.
		media: (e?.media ?? [{ url: null, thumb_url: null }]).map((m) => ({
			url: m.url ?? '',
			thumb_url: m.thumb_url ?? ''
		}))
	};
}

// toBody sends a count only when the form shows it, so switching the type
// drops the numbers the old type used, and the sides and a ladder go with them.
// The server trims the text, drops empty media rows and sets reps from a ladder.
export function toBody(d: Draft, shown: (c: Count) => boolean) {
	const counts = Object.fromEntries(allCounts.map((c) => [c, shown(c) ? d[c] : null]));
	return {
		name: d.name,
		kind: d.kind,
		notes: d.notes,
		source: d.source,
		tags: d.tags.split(','),
		...counts,
		sides: !allCounts.some(shown)
			? 'none'
			: d.sides === 'alternate' && d.kind !== 'timed_reps'
				? 'sequential'
				: d.sides,
		side_switch_seconds: allCounts.some(shown) && sideCount(d) === 2 ? d.side_switch_seconds : null,
		ladder: d.kind === 'timed_reps' ? d.ladder : null,
		test: d.test,
		target_pct: d.kind === 'timed_reps' ? d.target_pct : null,
		media: d.media
	};
}

const fieldLabels: Record<string, string> = {
	...countLabels,
	ladder: 'Ladder',
	sides: 'Sides',
	side_switch_seconds: 'Switch time',
	target_pct: 'Target',
	name: 'Name',
	kind: 'Type',
	notes: 'Notes',
	source: 'Source',
	tags: 'Labels',
	body: 'The form'
};

// fieldLabel names a field the server found a problem with, such as media[0].
export function fieldLabel(field: string): string {
	const media = /^media\[(\d+)\]$/.exec(field);
	if (media) return `Media row ${Number(media[1]) + 1}`;
	return fieldLabels[field] ?? field;
}

export function distinct(values: string[]) {
	return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export function sourcesOf(exercises: Exercise[]) {
	return distinct(exercises.flatMap((e) => (e.source ? [e.source] : [])));
}

export function summary(d: Pick<Exercise, 'kind' | 'sides' | Count>): string {
	const numbers = countSummary(d);
	return numbers && sideCount(d) === 2 ? `${numbers} per side` : numbers;
}

function countSummary(d: Pick<Exercise, 'kind' | Count>): string {
	if (d.kind === 'open') return d.duration_seconds ? formatDuration(d.duration_seconds) : '';
	if (d.sets && d.reps) return `${d.sets}×${d.reps}`;
	if (d.sets) return plural(d.sets, 'set');
	if (d.reps) return plural(d.reps, 'rep');
	return '';
}

export function formatDuration(seconds: number): string {
	const parts = [
		[Math.floor(seconds / 3600), 'h'],
		[Math.floor((seconds % 3600) / 60), 'm'],
		[seconds % 60, 's']
	].filter(([n]) => n);
	return parts.map(([n, unit]) => `${n}${unit}`).join(' ') || '0s';
}

// formatMinutes is a length rounded to the nearest minute, as 1h 31m, and never
// less than 1m.
export function formatMinutes(seconds: number): string {
	return formatDuration(Math.max(1, Math.round(seconds / 60)) * 60);
}

// fresh empties the kept GET answers first, for an exercise made in another
// tab.
export async function loadExercises(fresh = false): Promise<Exercise[]> {
	if (fresh) forget();
	return (await request<{ exercises: Exercise[] }>('GET', '/api/v1/exercises')).exercises;
}
