import { addDays, daysBetween, formatDate, mondayOf } from './dates';
import type { Scale } from './grades';
import type { Sides } from './exercise';
import { boards, disciplines, settings, type Climb, type HistorySession, type LoggedSet, type RunSummary, type SetFields } from './run';
import { plural } from './text';

export type DatedClimb = Climb & { run: string; local_date: string };
export type DatedSet = LoggedSet & { run: string; local_date: string; name: string; kind: string; tags: string[]; test?: string | null };

// A span of days a chart covers: the last ten weeks, a cycle, or any two days.
export type Span = { key: string; from: string; to: string; cycle: { id: string; name: string } | null };

// tenWeeks ends with the week holding today.
export function tenWeeks(today: string): Span {
	return { key: '10w', from: addDays(mondayOf(today), -63), to: today, cycle: null };
}

// readSpan reads a span from a URL's range: 10w, cycle:<id> or from:to. Any
// other value is the last ten weeks, and a custom span ends today at the latest.
// Ten weeks and a custom span start no earlier than first, the day of the
// first session: weeks before it are not time off, and drew as empty bars.
export function readSpan(
	key: string | null,
	today: string,
	cycles: { id: string; name: string; starts: string; ends: string }[],
	first?: string
): Span {
	// The four full weeks before this one, as Today's tiles count them.
	if (key === '4w') return { key, from: addDays(mondayOf(today), -28), to: addDays(mondayOf(today), -1), cycle: null };
	const c = key?.startsWith('cycle:') ? cycles.find((c) => c.id === key.slice(6)) : undefined;
	if (c && c.starts <= today) return { key: key!, from: c.starts, to: c.ends, cycle: { id: c.id, name: c.name } };
	const m = key?.match(/^(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/);
	if (m && real(m[1]) && real(m[2]) && m[1] <= m[2] && m[1] <= today) {
		const to = m[2] < today ? m[2] : today;
		const from = first && m[1] < first ? (first < to ? first : to) : m[1];
		return { key: key!, from, to, cycle: null };
	}
	const ten = tenWeeks(today);
	return first && first <= today && ten.from < mondayOf(first) ? { ...ten, from: mondayOf(first) } : ten;
}

// A URL can name a day no calendar has, such as Feb 30.
const real = (day: string) => {
	const t = Date.parse(`${day}T00:00:00Z`);
	return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === day;
};

// monthsBack is the custom span of the last n months, ending today. A day the
// earlier month lacks becomes its last, so a month back from Mar 31 starts
// Mar 1.
export function monthsBack(n: number, today: string): string {
	const [y, m, d] = today.split('-').map(Number);
	const month = new Date(Date.UTC(y, m - 1 - n, 1));
	const last = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
	month.setUTCDate(Math.min(d, last));
	return `${addDays(month.toISOString().slice(0, 10), 1)}:${today}`;
}

// tick is the month's name on a chart's time axis, set only on the bucket a
// month starts in, or a cycle's week number.
export type Bucket = { from: string; to: string; tick: string };

const nextMonth = (first: string) => {
	const d = new Date(`${first}T00:00:00Z`);
	d.setUTCMonth(d.getUTCMonth() + 1);
	return d.toISOString().slice(0, 10);
};

// buckets splits a span into weeks, or into months past 190 days, oldest
// first. A cycle's weeks count from its first day; other weeks run Monday to
// Sunday. The first bucket starts no earlier than the span. now is the
// bucket holding today, or -1 for a span that is over.
export function buckets(s: Span, today: string): { buckets: Bucket[]; now: number; per: 'week' | 'month' } {
	const out: Bucket[] = [];
	const per = !s.cycle && daysBetween(s.from, s.to) > 190 ? 'month' : 'week';
	if (s.cycle) {
		// A long cycle names every fourth week, so the ticks stay readable.
		const every = daysBetween(s.from, s.to) > 16 * 7 ? 4 : 1;
		for (let from = s.from, w = 1; from <= s.to; from = addDays(from, 7), w++) {
			const to = addDays(from, 6);
			out.push({ from, to: to < s.to ? to : s.to, tick: (w - 1) % every ? '' : `W${w}` });
		}
	} else if (per === 'month') {
		for (let first = `${s.from.slice(0, 7)}-01`; first <= s.to; first = nextMonth(first)) {
			out.push({ from: first < s.from ? s.from : first, to: addDays(nextMonth(first), -1), tick: formatDate(first, { month: 'short' }) });
		}
	} else {
		for (let monday = mondayOf(s.from); monday <= s.to; monday = addDays(monday, 7)) {
			const to = addDays(monday, 6);
			const tick = Number(monday.slice(8)) <= 7 ? formatDate(monday, { month: 'short' }) : '';
			out.push({ from: monday < s.from ? s.from : monday, to, tick });
		}
	}
	return { buckets: out, now: out.findIndex((b) => b.from <= today && today <= b.to), per };
}

const within = (b: Bucket, date: string) => b.from <= date && date <= b.to;
const tenth = (n: number) => Math.round(n * 10) / 10;

// hours is the logged training time in each bucket.
export function hours(runs: RunSummary[], bs: Bucket[]): number[] {
	return bs.map((b) => runs.reduce((h, r) => h + (within(b, r.local_date) ? (r.elapsed_seconds ?? 0) / 3600 : 0), 0));
}

// trendWeeks are the eight full weeks before the one holding today, oldest
// first: the four a trend compares with, then the four it reports.
export function trendWeeks(today: string): Bucket[] {
	return Array.from({ length: 8 }, (_, i) => {
		const from = addDays(mondayOf(today), 7 * (i - 8));
		return { from, to: addDays(from, 6), tick: '' };
	});
}

// A trend is a figure for the last four full weeks, the same figure for the
// four before, null when the record does not start by the first of them, and
// the figure for each of the eight weeks: null for a week before the record,
// and 0 for a week in it with nothing to measure, such as a rate with no climbs.
export type Trend = { now: number | null; then: number | null; weeks: (number | null)[] };

// trends are the hours and climbs a week, and the send and flash rates, of
// the eight trend weeks. first is the day of the first session; unique counts
// each climb once.
export function trends(
	runs: RunSummary[],
	climbs: DatedClimb[],
	weeks: Bucket[],
	first: string,
	unique = false
): Record<'hours' | 'climbs' | 'sent' | 'flash', Trend> {
	const full = first <= weeks[0].from;
	const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
	// The climbs of the four weeks from week i.
	const inside = (i: number) => climbs.filter((c) => weeks[i].from <= c.local_date && c.local_date <= weeks[i + 3].to);
	const trend = (of: (i: number) => number | null, weekly: (number | null)[]): Trend => ({
		now: of(4),
		then: full ? of(0) : null,
		weeks: weekly.map((v, i) => (weeks[i].to < first ? null : (v ?? 0)))
	});
	const time = hours(runs, weeks);
	const count = counts(climbs, weeks, unique).map((c) => c.boulders + c.routes);
	return {
		hours: trend((i) => tenth(sum(time.slice(i, i + 4)) / 4), time),
		climbs: trend((i) => tenth(sum(count.slice(i, i + 4)) / 4), count),
		sent: trend((i) => sendRate(inside(i)), perBucket(climbs, weeks, sendRate)),
		flash: trend((i) => flashRate(inside(i)), perBucket(climbs, weeks, flashRate))
	};
}

export const isBoulder = (c: Pick<Climb, 'discipline'>) => c.discipline === 'boulder';

// A filter on climbs, grouped as a climb's setup is. A climb shows when it
// matches a pick in every group that has one.
export const filterGroups = {
	discipline: { label: 'Discipline', options: disciplines },
	setting: { label: 'Indoor or outdoor', options: settings },
	board: { label: 'Board', options: { kilter: boards.kilter, moon: boards.moon, tension: boards.tension, spray: boards.spray, custom: boards.custom } }
};
export type FilterGroup = keyof typeof filterGroups;
export type ClimbFilter = Record<FilterGroup, string[]>;
const groups = Object.keys(filterGroups) as FilterGroup[];

// A board is only for an indoor boulder, so boards close when only routes or
// only outdoor is picked.
export const boardsOpen = (f: ClimbFilter) =>
	(!f.discipline.length || f.discipline.includes('boulder')) && !(f.setting.length === 1 && f.setting[0] === 'outdoor');

export function readFilter(params: URLSearchParams): ClimbFilter {
	const f = {} as ClimbFilter;
	for (const g of groups) f[g] = [...new Set((params.get(g) ?? '').split(','))].filter((v) => Object.hasOwn(filterGroups[g].options, v));
	if (!boardsOpen(f)) f.board = [];
	return f;
}

// filterName says what the filter shows as the owner would, such as Indoor
// routes or Tension, Spray boulders. A board means an indoor boulder, and
// sport with trad is every route.
export function filterName(f: ClimbFilter): string {
	const names = f.board.map((b) => filterGroups.board.options[b as keyof typeof filterGroups.board.options]);
	const routes = f.discipline.filter((d) => d !== 'boulder');
	const kinds = [
		names.length ? `${names.join(', ')} boulders` : f.discipline.includes('boulder') ? 'boulders' : '',
		routes.length === 2 ? 'routes' : routes.length ? `${routes[0]} routes` : ''
	].filter(Boolean);
	const where = (!names.length || routes.length) && f.setting.length === 1 ? settings[f.setting[0] as keyof typeof settings] : '';
	const words = [where, kinds.join(' and ') || 'climbs'].filter(Boolean).join(' ');
	return words === 'climbs' ? 'All climbs' : words[0].toUpperCase() + words.slice(1);
}

// filterQuery is the filter as URL parameters, each led by &.
export const filterQuery = (f: ClimbFilter) =>
	groups
		.filter((g) => f[g].length)
		.map((g) => `&${g}=${f[g].join(',')}`)
		.join('');

// A board narrows only boulders: a route still shows when its discipline was
// picked.
export const passes = (c: Pick<Climb, FilterGroup>, f: ClimbFilter) =>
	(!f.discipline.length || f.discipline.includes(c.discipline)) &&
	(!f.setting.length || f.setting.includes(c.setting)) &&
	(!f.board.length || (isBoulder(c) ? f.board.includes(c.board ?? '') : f.discipline.includes(c.discipline)));

// mixOf is where a climb was, for the mix of climbing: on which board, in
// the gym or outside.
export function mixOf(c: Pick<Climb, FilterGroup>): string {
	if (!isBoulder(c)) return c.setting === 'outdoor' ? 'Outdoor routes' : 'Indoor routes';
	if (c.setting === 'outdoor') return 'Outdoor boulders';
	return c.board && c.board !== 'none' ? `${boards[c.board as keyof typeof boards]} board` : 'Gym boulders';
}

// The rates below count graded climbs only: an ungraded climb is never a send.
const graded = <T extends Pick<Climb, 'grade_system'>>(climbs: T[]) => climbs.filter((c) => c.grade_system);
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : null);

// sendRate is the share of graded climbs sent, as a whole percent.
export const sendRate = (climbs: Pick<Climb, 'sent' | 'grade_system'>[]) => percent(graded(climbs).filter((c) => c.sent).length, graded(climbs).length);

// flashRate is the share of graded climbs sent on the first go.
export const flashRate = (climbs: Pick<Climb, 'goes' | 'grade_system'>[]) => percent(graded(climbs).filter((c) => c.goes[0] === 'send').length, graded(climbs).length);

// perBucket is a figure for each bucket's climbs, null for a bucket without any.
export function perBucket<T extends DatedClimb>(climbs: T[], bs: Bucket[], figure: (cs: T[]) => number | null): (number | null)[] {
	return bs.map((b) => {
		const mine = climbs.filter((c) => within(b, c.local_date));
		return mine.length ? figure(mine) : null;
	});
}

// tries is how many times a climb was tried. Every try counts as a climb in
// the totals. A climb saved before goes were kept may hold none, and still
// counts once.
export const tries = (c: Pick<Climb, 'goes'>) => Math.max(1, c.goes.length);
export const totalTries = (climbs: Pick<Climb, 'goes'>[]) => climbs.reduce((n, c) => n + tries(c), 0);

// climbTally names every try, and the climbs apart when some took more than one.
export function climbTally(climbs: Pick<Climb, 'goes'>[]): string {
	const n = totalTries(climbs);
	return `${plural(n, 'climb')}${n > climbs.length ? `, ${climbs.length} unique` : ''}`;
}

// climbCount is every try, or with unique each climb once.
export const climbCount = (climbs: Pick<Climb, 'goes'>[], unique: boolean) => (unique ? climbs.length : totalTries(climbs));

// counts is the number of climbs in each bucket, boulders and routes apart.
export function counts(climbs: DatedClimb[], bs: Bucket[], unique = false): { boulders: number; routes: number }[] {
	return bs.map((b) => {
		const mine = climbs.filter((c) => within(b, c.local_date));
		const boulders = climbCount(mine.filter(isBoulder), unique);
		return { boulders, routes: climbCount(mine, unique) - boulders };
	});
}

// The try a climb was first sent on, 1 for a flash, or null when it was not sent.
const sendTry = (c: Pick<Climb, 'goes' | 'sent'>) => (c.sent && c.goes.includes('send') ? c.goes.indexOf('send') + 1 : null);

const average = (xs: number[]) => (xs.length ? tenth(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

type Sized = { climbs: number; tries: number };
type PerSession = { sessions: number; all: Sized | null; boulders: Sized | null; routes: Sized | null };

// Boulders and routes are each averaged over the sessions that had them.
export function perSession(climbs: DatedClimb[]): PerSession {
	const of = (cs: DatedClimb[]): Sized | null => {
		const n = new Set(cs.map((c) => c.run)).size;
		return n ? { climbs: tenth(cs.length / n), tries: tenth(totalTries(cs) / n) } : null;
	};
	return {
		sessions: new Set(climbs.map((c) => c.run)).size,
		all: of(climbs),
		boulders: of(climbs.filter(isBoulder)),
		routes: of(climbs.filter((c) => !isBoulder(c)))
	};
}

type PerClimb = { climbs: number; sent: number; tries: number; toSend: number | null };

// A climb counts once, however many times it was sent.
export function perClimb(climbs: Climb[]): PerClimb | null {
	if (!climbs.length) return null;
	const sends = climbs.flatMap((c) => sendTry(c) ?? []);
	return { climbs: climbs.length, sent: sends.length, tries: tenth(totalTries(climbs) / climbs.length), toSend: average(sends) };
}

// Whole percents: first, second, third and fourth or later try.
export function sendsByTry(climbs: Climb[]): { sent: number; shares: number[] } | null {
	const sends = climbs.flatMap((c) => sendTry(c) ?? []);
	if (!sends.length) return null;
	const share = (test: (n: number) => boolean) => Math.round((sends.filter(test).length / sends.length) * 100);
	return { sent: sends.length, shares: [share((n) => n === 1), share((n) => n === 2), share((n) => n === 3), share((n) => n >= 4)] };
}

// A grade with fewer climbs than this is too thin to say where sending stops.
export const fewClimbs = 5;

type GradeRow = { grade: string; tried: number; sent: number; rate: number; toSend: number | null; few: boolean };

export function gradeRows(climbs: Climb[], scale: Scale): GradeRow[] {
	return scale.grades
		.map((grade, i) => {
			const mine = climbs.filter((c) => rank(c, scale) === i);
			const sends = mine.flatMap((c) => sendTry(c) ?? []);
			return { grade, tried: mine.length, sent: sends.length, rate: Math.round((sends.length / (mine.length || 1)) * 100), toSend: average(sends), few: mine.length < fewClimbs };
		})
		.filter((r) => r.tried)
		.reverse();
}

// The easiest grade with enough climbs where under half were sent.
export const limitGrade = (rows: GradeRow[]): string | null => rows.findLast((r) => !r.few && r.sent * 2 < r.tried)?.grade ?? null;

// Days before the first session and after today are no rest; a bucket wholly
// outside them is null.
export function restDays(dates: string[], bs: Bucket[], today: string, first: string): (number | null)[] {
	const trained = new Set(dates);
	return bs.map((b) => {
		const from = b.from < first ? first : b.from;
		const to = b.to > today ? today : b.to;
		if (from > to) return null;
		let best = 0;
		let run = 0;
		for (let d = from; d <= to; d = addDays(d, 1)) {
			run = trained.has(d) ? 0 : run + 1;
			best = Math.max(best, run);
		}
		return best;
	});
}

// A week with no climbing session has 0 climbs a session, and the figure for
// four weeks is over their pooled climbs.
export function sessionTrends(runs: RunSummary[], climbs: DatedClimb[], weeks: Bucket[], first: string): Record<'sessions' | 'perSession', Trend> {
	const full = first <= weeks[0].from;
	const inWeek = <T extends { local_date: string }>(xs: T[], i: number, n = 1) => xs.filter((x) => weeks[i].from <= x.local_date && x.local_date <= weeks[i + n - 1].to);
	const weekly = (xs: (number | null)[]) => xs.map((v, i) => (weeks[i].to < first ? null : (v ?? 0)));
	const per = (i: number, n: number) => perSession(inWeek(climbs, i, n)).all?.climbs ?? null;
	const sessions = weeks.map((_, i) => inWeek(runs, i).length);
	return {
		sessions: {
			now: tenth(sessions.slice(4).reduce((a, b) => a + b, 0) / 4),
			then: full ? tenth(sessions.slice(0, 4).reduce((a, b) => a + b, 0) / 4) : null,
			weeks: weekly(sessions)
		},
		perSession: { now: per(4, 4), then: full ? per(0, 4) : null, weeks: weekly(weeks.map((_, i) => per(i, 1))) }
	};
}

// gradeScale is the scale most of these climbs were graded in.
export function gradeScale(climbs: Climb[], scales: Scale[]): Scale | null {
	const n = new Map<string, number>();
	for (const c of climbs) if (c.grade_system) n.set(c.grade_system, (n.get(c.grade_system) ?? 0) + 1);
	const top = [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
	return scales.find((s) => s.system === top) ?? null;
}

// hardest is the hardest send, as a position in the scale, or null when none
// is graded in it.
function hardest(climbs: Climb[], scale: Scale): number | null {
	const sent = climbs
		.filter((c) => c.sent && c.grade_system === scale.system)
		.map((c) => scale.grades.indexOf(c.grade!))
		.filter((i) => i >= 0);
	return sent.length ? Math.max(...sent) : null;
}

// grades is the hardest send in each bucket.
export function grades(climbs: DatedClimb[], bs: Bucket[], scale: Scale): (number | null)[] {
	return bs.map((b) => hardest(climbs.filter((c) => within(b, c.local_date)), scale));
}

// An exercise's history charts one measure: the added weight where any set
// carries some, then the time under load where the sets are timed, then reps.
export type Measure = 'kg' | 's' | 'reps';

const timed = (x: SetFields) => !!(x.seconds || x.rep_seconds?.length);

// A set holds something when it was done: a run can log a row left empty, and
// a timed set whose every hang was skipped has 0 reps.
const done = (x: SetFields) => !!(x.weight_kg || x.reps || (x.reps === null && timed(x)));

export function measure(sessions: { sets: SetFields[] }[]): Measure {
	const sets = sessions.flatMap((s) => s.sets).filter(done);
	if (sets.some((x) => x.weight_kg)) return 'kg';
	if (sets.some(timed) && sets.every(timed)) return 's';
	return 'reps';
}

export function setValue(x: SetFields, m: Measure): number {
	if (m === 'kg') return x.weight_kg ?? 0;
	if (m === 's') return x.rep_seconds?.length ? x.rep_seconds.reduce((a, b) => a + b, 0) : (x.reps ?? 1) * (x.seconds ?? 0);
	return x.reps ?? 0;
}

// A tie on the measure goes to the set with more reps or seconds.
const score = (x: SetFields, m: Measure) => setValue(x, m) * 1000 + (x.reps ?? x.seconds ?? 0);

export function bestSet<T extends SetFields>(sets: T[], m: Measure): T | null {
	return sets.filter(done).reduce<T | null>((b, x) => (!b || score(x, m) > score(b, m) ? x : b), null);
}

export type Mark = { i: number; v: number; best?: boolean; hollow?: boolean };

// setMarks are the sets of the session in slot i, the best leading, each
// other value once.
export function setMarks(sets: SetFields[], i: number, m: Measure): Mark[] {
	const b = bestSet(sets, m);
	if (!b) return [];
	const top = setValue(b, m);
	const rest = new Set(
		sets
			.filter(done)
			.map((x) => setValue(x, m))
			.filter((v) => v !== top)
	);
	return [{ i, v: top, best: true }, ...[...rest].map((v) => ({ i, v }))];
}

const rank = (c: Climb, scale: Scale) => (c.grade_system === scale.system ? scale.grades.indexOf(c.grade!) : -1);

export function topSend(climbs: Climb[], scale: Scale): Climb | null {
	return climbs.filter((c) => c.sent && rank(c, scale) >= 0).sort((a, b) => rank(b, scale) - rank(a, scale))[0] ?? null;
}

// climbMarks are the graded climbs of the session in slot i. The hardest
// send is the best; a climb not sent is hollow.
export function climbMarks(climbs: Climb[], i: number, scale: Scale): Mark[] {
	const lead = topSend(climbs, scale);
	return climbs.filter((c) => rank(c, scale) >= 0).map((c) => ({ i, v: rank(c, scale), best: c === lead, hollow: !c.sent }));
}

export const clock = (s: number) => `${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`;

// figure writes a set as its number and its unit. Short leaves out a weighted
// ladder's seconds.
export function figure(x: SetFields, m: Measure, short = false): [string, string] {
	const w = x.weight_kg ?? 0;
	const ladder = x.rep_seconds?.length ? x.rep_seconds.join('/') : null;
	if (m === 'kg' && w) {
		if (ladder) return short ? [`${w}`, 'kg'] : [`${w}`, `kg · ${ladder} s`];
		if (x.reps !== null) return [`${x.reps} × ${w}`, 'kg'];
		return x.seconds ? [`${w}`, `kg · ${x.seconds} s`] : [`${w}`, 'kg'];
	}
	if (ladder) return [ladder, 's'];
	if (x.reps !== null) return x.seconds ? [`${x.reps} × ${x.seconds}`, 's'] : [`${x.reps}`, 'reps'];
	return (x.seconds ?? 0) >= 60 ? [clock(x.seconds ?? 0), 'min'] : [`${x.seconds ?? 0}`, 's'];
}

// headline is the best of the latest session that has one, and how it moved
// since the one before that had one.
export function headline(sessions: HistorySession[], m: Measure, scale: Scale | null) {
	if (scale) {
		const [now, then] = sessions.filter((s) => topSend(s.climbs, scale));
		if (!now) return sessions.length ? { session: sessions[0], main: '–', small: '', change: null, step: 'grade' } : null;
		const t = topSend(now.climbs, scale)!;
		const p = then && topSend(then.climbs, scale)!;
		return { session: now, main: t.grade!, small: '', change: p ? rank(t, scale) - rank(p, scale) : null, step: 'grade' };
	}
	const [now, then] = sessions.filter((s) => s.sets.some(done));
	if (!now) return null;
	const b = bestSet(now.sets, m)!;
	const p = then && bestSet(then.sets, m)!;
	const [main, small] = figure(b, m);
	return { session: now, main, small, change: p ? tenth(setValue(b, m) - setValue(p, m)) : null, step: m as string };
}

// Warm-ups, cool-downs and mobility hold no load worth following, and an open
// step logs its elapsed time as a set. A test shows only in the Tests card.
const unloaded = ['warmup', 'cooldown', 'mobility'];
export const loaded = (s: DatedSet) => s.kind !== 'open' && !s.test && !s.tags.some((t) => unloaded.includes(t));

export type Lift = {
	exercise: string;
	name: string;
	measure: Measure;
	sessions: number;
	// The best set in each bucket, or null where the exercise was not done.
	best: (SetFields | null)[];
	latest: SetFields;
	// The best set's value in each session, oldest first.
	trend: number[];
	// The best set's value on each side in each session, oldest first, when the
	// exercise has sides and they differ in some session; else null.
	sides: { left: number[]; right: number[] } | null;
	// How far the best set moved from the first session to the latest, in the
	// measure's unit, or null after a single session.
	change: number | null;
};

// lifts follows each exercise across a range by its best set a session,
// measured as its own history page measures it. The most done comes first.
export function lifts(sets: DatedSet[], bs: Bucket[], sidesOf: Record<string, Sides> = {}): Lift[] {
	const byExercise = new Map<string, DatedSet[]>();
	for (const s of sets) {
		if (!loaded(s)) continue;
		byExercise.set(s.exercise, [...(byExercise.get(s.exercise) ?? []), s]);
	}
	const out: Lift[] = [];
	for (const [exercise, mine] of byExercise) {
		const runs = new Map<string, DatedSet[]>();
		for (const s of mine) runs.set(s.run, [...(runs.get(s.run) ?? []), s]);
		const m = measure([...runs.values()].map((sets) => ({ sets })));
		const tops = [...runs.values()].flatMap((sets) => bestSet(sets, m) ?? []);
		if (!tops.length) continue;
		const sided = (sidesOf[exercise] ?? 'none') !== 'none';
		// A side's sets alternate in the order logged, as setLines pairs them.
		const side = (sets: DatedSet[], k: 0 | 1) => {
			const b = bestSet(sets.filter(done).filter((_, j) => j % 2 === k), m);
			return b ? setValue(b, m) : 0;
		};
		const kept = [...runs.values()].filter((sets) => bestSet(sets, m));
		const left = sided ? kept.map((sets) => side(sets, 0)) : [];
		const right = sided ? kept.map((sets) => side(sets, 1)) : [];
		const first = tops[0];
		const latest = tops.at(-1)!;
		out.push({
			exercise,
			name: mine.at(-1)!.name,
			measure: m,
			sessions: tops.length,
			best: bs.map((b) => bestSet(tops.filter((x) => within(b, x.local_date)), m)),
			latest,
			trend: tops.map((x) => setValue(x, m)),
			sides: sided && left.some((v, i) => v !== right[i]) ? { left, right } : null,
			change: tops.length > 1 ? tenth(setValue(latest, m) - setValue(first, m)) : null
		});
	}
	return out.sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name));
}

// progressFrom is a link back to Progress, with its view and range, when from
// names one.
export const progressFrom = (from: string | null) => from?.match(/^\/history\/progress(\?[^#]*)?$/)?.[0];

// workText writes what a set did: its reps, its seconds, or both.
export function workText(x: SetFields): string {
	if (x.rep_seconds?.length) return `${x.rep_seconds.join('/')} s`;
	if (x.reps !== null && x.seconds) return `${plural(x.reps, 'rep')} · ${x.seconds} s`;
	if (x.reps !== null) return plural(x.reps, 'rep');
	const s = x.seconds ?? 0;
	return s >= 60 ? `${clock(s)} min` : `${s} s`;
}

type SetLine = { from: number; to: number; work: string; load: string };

// setLines are a session's done sets in order, as History's session view
// numbers them, with alike sets in a row on one line. A side's pair is one
// set; when its sides differ both show, each named. Weighed says the
// exercise is lifted, so a set without weight says body weight.
export function setLines(sets: SetFields[], sides: number, weighed: boolean): SetLine[] {
	const finished = sets.filter(done);
	const lines: SetLine[] = [];
	// Sides that differ show both, with a shared unit once: "L 8 / R 7 reps".
	const both = (a: string, b: string) => {
		if (a === b) return a;
		const unit = (t: string) => t.match(/ [^\d]+$/)?.[0] ?? '';
		return unit(a) && unit(a) === unit(b) ? `L ${a.slice(0, -unit(a).length)} / R ${b}` : `L ${a} / R ${b}`;
	};
	const load = (x: SetFields) => (x.weight_kg ? `${x.weight_kg} kg` : weighed ? 'body weight' : '');
	for (let k = 0; k < finished.length; k += sides) {
		const l = finished[k];
		const r = finished[k + sides - 1] ?? l;
		const line = { work: both(workText(l), workText(r)), load: both(load(l), load(r)) };
		const last = lines.at(-1);
		const n = k / sides + 1;
		if (last && last.work === line.work && last.load === line.load) last.to = n;
		else lines.push({ from: n, to: n, ...line });
	}
	return lines;
}

// timeUnderTension is the hang seconds done in each bucket, over the hangs
// timed a rep at a time. A hang cut short counts what it held.
export function timeUnderTension(sets: DatedSet[], bs: Bucket[]): number[] {
	const hangs = sets.filter((s) => loaded(s) && s.kind === 'timed_reps');
	return bs.map((b) => hangs.filter((s) => within(b, s.local_date)).reduce((t, s) => t + (done(s) ? setValue(s, 's') : 0), 0));
}

export type Zones = { plain: number[]; easy: number[]; hard: number[]; limit: number[] };

// zones splits each bucket's tries by how near they were to the hardest send
// in the 8 weeks before the bucket. Limit is at or above it, hard one grade
// below, easy two or more below. A bucket with no send before it, and a climb
// with no grade on the scale, count as plain.
export function zones(climbs: DatedClimb[], bs: Bucket[], scale: Scale, unique: boolean): Zones {
	const z: Zones = { plain: [], easy: [], hard: [], limit: [] };
	for (const b of bs) {
		const hardestBefore = hardest(
			climbs.filter((c) => c.local_date >= addDays(b.from, -56) && c.local_date < b.from),
			scale
		);
		const n = { plain: 0, easy: 0, hard: 0, limit: 0 };
		for (const c of climbs.filter((c) => within(b, c.local_date))) {
			const r = rank(c, scale);
			const zone = hardestBefore === null || r < 0 ? 'plain' : r >= hardestBefore ? 'limit' : r === hardestBefore - 1 ? 'hard' : 'easy';
			n[zone] += climbCount([c], unique);
		}
		for (const k of Object.keys(n) as (keyof Zones)[]) z[k].push(n[k]);
	}
	return z;
}
