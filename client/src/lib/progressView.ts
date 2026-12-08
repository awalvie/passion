import type { Sides } from './exercise';
import { formatDate, shortDate } from './dates';
import type { Scale } from './grades';
import type { Cycle } from './plan';
import {
	buckets,
	climbCount,
	counts,
	figure,
	filterQuery,
	flashRate,
	gradeRows,
	gradeScale,
	hours,
	isBoulder,
	grades as topGrades,
	lifts,
	timeUnderTension,
	zones,
	limitGrade,
	mixOf,
	monthsBack,
	passes,
	perBucket,
	perClimb,
	perSession,
	readFilter,
	restDays,
	sendRate,
	sendsByTry,
	trends,
	trendWeeks,
	type Bucket,
	type ClimbFilter,
	type DatedClimb,
	type DatedSet,
	type Lift,
	type Span
} from './progress';
import type { RunSummary } from './run';

export const views = ['time', 'climbs', 'grade', 'strength'] as const;
export type View = (typeof views)[number];

// A finished session with the ratings from its journal. They are missing from
// a session that has none.

// What the Progress loader fetches: the record, and the range's slice of it.
// Everything the page draws is derived from it by progressView.
export type ProgressLoad = {
	today: string;
	// The day of the first finished session.
	first: string;
	span: Span;
	cycles: Cycle[];
	finished: RunSummary[];
	climbs: DatedClimb[];
	sets: DatedSet[];
	// The climbs of the eight trend weeks.
	recent: DatedClimb[];
	// The climbs of the eight weeks before the range, for the zones of its first weeks.
	earlier?: DatedClimb[];
	// How each exercise uses the left and right arm, by id.
	sides?: Record<string, Sides>;
	scales: Scale[];
};

const tenth = (n: number) => Math.round(n * 10) / 10;
const pct = (v: number | null) => (v === null ? '–' : `${v}%`);
const line = (points: (number | null)[]) => points.flatMap((v, i) => (v === null ? [] : [{ i, v, best: true }]));
const inside = (b: Bucket, date: string) => b.from <= date && date <= b.to;
const mean = (xs: number[]) => (xs.length ? tenth(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

// The most felt-hard sessions in a row that call for a word: 9 or more out of
// 10, three times running. A session without a rating breaks the run.
export const hardRpe = 9;
export const hardRun = 3;

// hardStretch is the latest run of sessions that felt hard, as how many and
// the day the run ended, or null when none reached hardRun.
export function hardStretch(runs: RunSummary[]): { n: number; end: string } | null {
	let n = 0;
	let found: { n: number; end: string } | null = null;
	for (const r of runs.toSorted((a, b) => a.started_at.localeCompare(b.started_at))) {
		n = r.rpe != null && r.rpe >= hardRpe ? n + 1 : 0;
		if (n >= hardRun) found = { n, end: r.local_date };
	}
	return found;
}

export type Tile = { label: string; t: ReturnType<typeof trends>['hours']; unit: string; view: View };

// progressView is everything the Progress page draws, from the loaded record,
// the URL's parameters and the week picked on a chart (or null). The page
// only displays it.
export function progressView(load: ProgressLoad, params: URLSearchParams, chosen: { key: string; i: number } | null) {
	const { today, first, span } = load;
	const view: View = (views as readonly string[]).includes(params.get('view') ?? '') ? (params.get('view') as View) : 'time';
	const unique = params.get('count') === 'unique';
	const filter = readFilter(params);
	const fromToday = params.get('from') === '/';
	const href = (v: string, range: string, f: ClimbFilter = filter, u = unique) =>
		`?view=${v}&range=${range}${filterQuery(f)}${u ? '&count=unique' : ''}${fromToday ? '&from=/' : ''}`;
	const on = (...v: View[]) => v.includes(view);

	const chart = buckets(span, today);
	const bs = chart.buckets;
	const per = chart.per;
	const to = span.to < today ? span.to : today;
	const runs = load.finished.filter((r) => r.local_date >= span.from && r.local_date <= to);

	// A week still to come counts for nothing in an average.
	const passed = chart.now === -1 ? bs.length : chart.now + 1;
	const picked = chosen?.key === span.key && chosen.i < passed ? chosen.i : null;
	const inPick = <T extends { local_date: string }>(xs: T[]) => (picked === null ? xs : xs.filter((x) => inside(bs[picked], x.local_date)));

	// An average is over the full weeks, or months, from the first session's;
	// the one under way shows in the bars only.
	const full = bs.flatMap((b, i) => (b.to < today && b.to >= first ? [i] : []));
	const average = (values: number[]) => (full.length ? tenth(full.reduce((n, i) => n + values[i], 0) / full.length) : '–');
	const perInfo = `A ${per} is the average over the full ${per}s of the range, from your first session's. The ${per} under way shows in the bars but not in the average.`;

	const charts = {
		pick: picked,
		names: bs.map((b) => (per === 'month' ? formatDate(b.from, { month: 'long', year: 'numeric' }) : `Week of ${shortDate(b.from)}`)),
		// A picked week names its date, and its neighbours drop theirs so the two do not overprint.
		ticks: bs.map((b, i) => (picked === null ? b.tick : i === picked ? (per === 'month' ? b.tick : shortDate(b.from)) : Math.abs(i - picked) === 1 ? '' : b.tick)),
		now: picked ?? chart.now
	};
	const when = picked === null ? '' : formatDate(bs[picked].from, per === 'month' ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });

	const quick = [
		{ label: '10 weeks', key: '10w' },
		{ label: '1 month', key: monthsBack(1, today) },
		{ label: '3 months', key: monthsBack(3, today) },
		{ label: '6 months', key: monthsBack(6, today) },
		{ label: '1 year', key: monthsBack(12, today) },
		{ label: today.slice(0, 4), key: `${today.slice(0, 4)}-01-01:${today}` }
	];
	// A span across a new year names both years, or a year back reads as no time.
	const spanDate = (date: string) => (span.from.slice(0, 4) === span.to.slice(0, 4) ? shortDate(date) : formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' }));
	const spanDates = span.from === span.to ? spanDate(span.from) : `${spanDate(span.from)} – ${spanDate(span.to)}`;
	const named = span.cycle ? span.cycle.name : span.key === '4w' ? 'Last 4 weeks' : quick.find((q) => q.key === span.key)?.label;
	const range = {
		quick,
		// A custom span is named by its dates.
		name: named ?? spanDates,
		dates: named ? spanDates : '',
		// The cycles the sheet offers: those begun, the latest first.
		cycles: load.cycles.filter((c) => c.starts <= today).sort((a, b) => b.starts.localeCompare(a.starts))
	};

	const time = hours(runs, bs);
	const rest = restDays(runs.map((r) => r.local_date), bs, today, first);
	const restFull = rest.filter((v, i): v is number => v !== null && full.includes(i));
	const bySession = (() => {
		const m = new Map<string, { name: string; n: number; h: number }>();
		for (const r of inPick(runs)) {
			const k = r.template ?? r.name;
			const e = m.get(k) ?? { name: r.name, n: 0, h: 0 };
			m.set(k, { name: e.name, n: e.n + 1, h: e.h + (r.elapsed_seconds ?? 0) / 3600 });
		}
		return [...m].sort((a, b) => b[1].h - a[1].h);
	})();

	// How hard sessions felt (out of 10) and the energy before them (out of 5),
	// from their journals: a chart each, or null when the range has no rating.
	const rating = (pick: (r: RunSummary) => number | null | undefined) =>
		runs.some((r) => pick(r) != null)
			? {
					figure: mean(inPick(runs).flatMap((r) => pick(r) ?? [])),
					marks: line(bs.map((b) => mean(runs.filter((r) => inside(b, r.local_date)).flatMap((r) => pick(r) ?? []))))
				}
			: null;
	const effort = {
		rpe: rating((r) => r.rpe),
		energy: rating((r) => r.energy),
		flag: (() => {
			const s = hardStretch(runs);
			return s ? `${s.n} sessions in a row felt ${hardRpe} or more out of 10, up to ${shortDate(s.end)}.` : '';
		})()
	};

	const shown = load.climbs.filter((c) => passes(c, filter));
	const perBucketCounts = counts(shown, bs, unique);
	const split = [
		{ label: 'Boulders', values: perBucketCounts.map((c) => c.boulders) },
		{ label: 'Routes', values: perBucketCounts.map((c) => c.routes) }
	];
	const inRange = inPick(shown);
	const mix = (() => {
		const m = new Map<string, number>();
		for (const c of inRange) m.set(mixOf(c), (m.get(mixOf(c)) ?? 0) + climbCount([c], unique));
		return [...m].sort((a, b) => b[1] - a[1]);
	})();
	const sessionFig = perSession(inRange);
	const gradedIn = inRange.filter((c) => c.grade_system).length;

	const tension = timeUnderTension(load.sets, bs);

	// A lift reads its best set: the latest session's, or the picked bucket's.
	const strength = lifts(load.sets, bs, load.sides).map((l: Lift) => {
		const x = picked === null ? l.latest : l.best[picked];
		if (!x) return { lift: l, main: '–', small: '', note: 'Not done' };
		const [main, small] = figure(x, l.measure);
		if (picked !== null) return { lift: l, main, small, note: '' };
		const c = l.change;
		return { lift: l, main, small, note: c === null ? '' : c === 0 ? 'Same' : `${c > 0 ? '+' : '−'}${Math.abs(c)} ${l.measure}` };
	});

	// Boulders and routes apart, as their grades are on different scales. A
	// picked week's bars are measured against the whole range's.
	const disciplines = [
		{ label: 'Boulders', range: shown.filter(isBoulder) },
		{ label: 'Routes', range: shown.filter((c) => !isBoulder(c)) }
	].flatMap(({ label, range }) => {
		const picks = inPick(range);
		const scale = gradeScale(picks, load.scales);
		if (!scale) return [];
		const rows = gradeRows(picks, scale);
		const tops = topGrades(range, bs, scale);
		const at = (picked === null ? tops : [tops[picked]]).filter((t): t is number => t !== null);
		return [
			{
				label,
				scale,
				marks: line(tops),
				top: at.length ? scale.grades[Math.max(...at)] : '–',
				rows,
				most: Math.max(...rows.map((r) => r.tried)),
				limit: limitGrade(rows),
				// Climbs graded in another system have no place on this scale.
				elsewhere: picks.filter((c) => c.grade_system && c.grade_system !== scale.system).length
			}
		];
	});

	// Tries by zone against the hardest send before each week, a chart a
	// discipline on one scale. A filter that hides a discipline hides its chart.
	const everything = [...(load.earlier ?? []), ...load.climbs].filter((c) => passes(c, filter));
	const zoned = [
		{ label: 'Boulders', pool: everything.filter(isBoulder) },
		{ label: 'Routes', pool: everything.filter((c) => !isBoulder(c)) }
	].flatMap(({ label, pool }) => {
		const scale = gradeScale(pool.filter((c) => c.local_date >= span.from), load.scales);
		if (!scale) return [];
		const z = zones(pool, bs, scale, unique);
		return z.plain.some((n, i) => n + z.easy[i] + z.hard[i] + z.limit[i]) ? [{ label, ...z }] : [];
	});
	const zoneTop = Math.max(...zoned.flatMap((z) => z.plain.map((n, i) => n + z.easy[i] + z.hard[i] + z.limit[i])), 0);

	// The tiles of the last four weeks. Nothing in the eight weeks before this
	// one leaves no trend to show.
	const weeks = trendWeeks(today);
	const ran = load.finished.filter((r) => r.local_date >= weeks[0].from && r.local_date <= weeks[7].to);
	const trend = ran.length ? trends(ran, load.recent, weeks, first, unique) : null;
	const tiles: Tile[] = trend
		? [
				{ label: 'Hours a week', t: trend.hours, unit: 'h', view: 'time' as View },
				{ label: 'Climbs a week', t: trend.climbs, unit: '', view: 'climbs' as View },
				{ label: 'Send rate', t: trend.sent, unit: '%', view: 'climbs' as View },
				{ label: 'Flash rate', t: trend.flash, unit: '%', view: 'climbs' as View }
			].filter((t) => t.t.now !== null)
		: [];

	return {
		view,
		on,
		unique,
		filter,
		fromToday,
		back: fromToday ? { href: '/', label: 'Today' } : { href: '/history', label: 'History' },
		href,
		fresh: load.finished.length === 0,
		span,
		range,
		per,
		perInfo,
		passed,
		picked,
		when,
		charts,
		tiles,
		time: {
			hours: tenth(picked === null ? time.reduce((a, b) => a + b, 0) : time[picked]),
			hoursPer: average(time),
			sessions: inPick(runs).length,
			bars: time,
			longestRest: picked === null ? (restFull.length ? `${Math.max(...restFull)} days` : '–') : `${rest[picked] ?? 0} days`,
			restPer: picked === null ? (restFull.length ? tenth(restFull.reduce((a, b) => a + b, 0) / restFull.length) : '–') : '',
			restBars: rest.map((v) => v ?? 0),
			bySession,
			effort
		},
		climbs: {
			none: !shown.length,
			// An empty page says whether the filter hid the climbs or there are none.
			filteredOut: filterQuery(filter) !== '' && load.climbs.length > 0,
			climbs: climbCount(inRange, true),
			tries: climbCount(inRange, false),
			perBucket: average(perBucketCounts.map((c) => c.boulders + c.routes)),
			split: split.filter((k) => k.values.some((v) => v)),
			splitTop: Math.max(...perBucketCounts.map((c) => Math.max(c.boulders, c.routes)), 0),
			sendRate: pct(sendRate(inRange)),
			flashRate: pct(flashRate(inRange)),
			sendMarks: line(perBucket(shown, bs, sendRate)),
			flashMarks: line(perBucket(shown, bs, flashRate)),
			gradedIn,
			mix,
			sessionFig,
			perClimb: {
				all: perClimb(inRange),
				boulders: perClimb(inRange.filter(isBoulder)),
				routes: perClimb(inRange.filter((c) => !isBoulder(c)))
			},
			byTry: sendsByTry(inRange)
		},
		disciplines,
		zones: { charts: zoned, top: zoneTop },
		strength,
		tension: tension.some((t) => t) ? { minutes: tension.map((t) => tenth(t / 60)), total: tenth((picked === null ? tension.reduce((a, b) => a + b, 0) : tension[picked]) / 60) } : null,
		n: bs.length
	};
}

export type ProgressView = ReturnType<typeof progressView>;
