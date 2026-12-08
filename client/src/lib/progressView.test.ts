import { expect, test } from 'vitest';
import { addDays, mondayOf } from './dates';
import type { Scale } from './grades';
import type { DatedClimb, DatedSet } from './progress';
import { hardStretch, progressView, type ProgressLoad } from './progressView';
import type { RunSummary } from './run';

const today = '2026-11-18';
const thisMonday = mondayOf(today);
const font = { system: 'font', grades: ['6a', '6b', '6c'] } as Scale;

const run = (n: number, date: string, o: Partial<RunSummary> = {}) =>
	({ id: `r${n}`, template: null, name: 'Session', local_date: date, started_at: `${date}T09:0${n % 10}:00Z`, finished_at: `${date}T10:00:00Z`, elapsed_seconds: 3600, ...o }) as RunSummary;
const climb = (date: string, o: Partial<DatedClimb> = {}) =>
	({ run: 'r1', local_date: date, discipline: 'boulder', setting: 'indoor', board: null, grade: '6a', grade_system: 'font', sent: true, goes: ['send'], ...o }) as DatedClimb;

function load(o: Partial<ProgressLoad> = {}): ProgressLoad {
	const finished = o.finished ?? [run(1, addDays(thisMonday, -14)), run(2, addDays(thisMonday, -7)), run(3, addDays(thisMonday, -6))];
	return {
		today,
		first: finished.reduce((d, r) => (r.local_date < d ? r.local_date : d), today),
		span: { key: '10w', from: addDays(thisMonday, -63), to: today, cycle: null },
		cycles: [],
		finished,
		climbs: [],
		sets: [],
		recent: [],
		scales: [font],
		...o
	};
}

const q = (s: string) => new URLSearchParams(s);

test('ten weeks: a bucket a week, ending in the week under way, with the hours in each', () => {
	const v = progressView(load(), q(''), null);
	expect(v.view).toBe('time');
	expect(v.n).toBe(10);
	expect(v.charts.now).toBe(9);
	expect(v.time.bars[7]).toBe(1);
	expect(v.time.bars[8]).toBe(2);
	expect(v.time.sessions).toBe(3);
	expect(v.range.name).toBe('10 weeks');
});

test('the last 4 weeks is its own range, named as Today names it, over four full weeks', () => {
	const v = progressView(load({ span: { key: '4w', from: addDays(thisMonday, -28), to: addDays(thisMonday, -1), cycle: null } }), q('range=4w'), null);
	expect(v.n).toBe(4);
	expect(v.range.name).toBe('Last 4 weeks');
	expect(v.time.sessions).toBe(3);
});

test('a picked week narrows the figures, and lasts only while its range does; a week to come cannot be picked', () => {
	const l = load();
	const v = progressView(l, q(''), { key: '10w', i: 8 });
	expect(v.picked).toBe(8);
	expect(v.time.hours).toBe(2);
	expect(v.time.sessions).toBe(2);
	expect(progressView(l, q(''), { key: '4w', i: 8 }).picked).toBeNull();
	expect(progressView(l, q(''), { key: '10w', i: 12 }).picked).toBeNull();
});

test('a filter narrows the climbs, and the link keeps view, range and filter', () => {
	const l = load({ climbs: [climb(addDays(thisMonday, -7)), climb(addDays(thisMonday, -7), { discipline: 'sport', grade: '6b' })] });
	const all = progressView(l, q('view=climbs'), null);
	expect(all.view).toBe('climbs');
	expect(all.climbs.climbs).toBe(2);
	const boulders = progressView(l, q('view=climbs&discipline=boulder&count=unique'), null);
	expect(boulders.climbs.climbs).toBe(1);
	expect(boulders.unique).toBe(true);
	expect(boulders.href('time', '10w')).toBe('?view=time&range=10w&discipline=boulder&count=unique');
	expect(progressView(l, q('discipline=boulder'), null).disciplines.map((d) => d.label)).toEqual(['Boulders']);
});

test('a filter that hides every climb says so, apart from no climbs at all', () => {
	const l = load({ climbs: [climb(addDays(thisMonday, -7))] });
	expect(progressView(l, q('discipline=sport'), null).climbs).toMatchObject({ none: true, filteredOut: true });
	expect(progressView(load(), q(''), null).climbs).toMatchObject({ none: true, filteredOut: false });
});

test('opened from Today, the way back leads to Today and every link keeps it', () => {
	const v = progressView(load(), q('from=/'), null);
	expect(v.back).toEqual({ href: '/', label: 'Today' });
	expect(v.href('climbs', '10w')).toBe('?view=climbs&range=10w&from=/');
});

test('no finished session is a fresh start', () => {
	expect(progressView(load({ finished: [] }), q(''), null).fresh).toBe(true);
});

test('effort is a chart each for how hard it felt and energy, each on its own scale, hidden with no rating', () => {
	const mon = addDays(thisMonday, -7);
	const rated = [run(1, mon, { rpe: 6, energy: 3 }), run(2, addDays(mon, 1), { rpe: 8 })];
	const e = progressView(load({ finished: rated }), q(''), null).time.effort;
	expect(e.rpe).toEqual({ figure: 7, marks: [{ i: 8, v: 7, best: true }] });
	expect(e.energy).toEqual({ figure: 3, marks: [{ i: 8, v: 3, best: true }] });
	const none = progressView(load(), q(''), null).time.effort;
	expect(none.rpe).toBeNull();
	expect(none.energy).toBeNull();
	expect(progressView(load({ finished: [run(1, mon, { rpe: 5 })] }), q(''), null).time.effort.energy).toBeNull();
});

test('effort flags 9 or more in 3 sessions in a row, and an unrated session breaks the run', () => {
	const d = (n: number) => addDays(thisMonday, -n);
	const hard = [run(1, d(5), { rpe: 9 }), run(2, d(4), { rpe: 10 }), run(3, d(3), { rpe: 9 })];
	expect(progressView(load({ finished: hard }), q(''), null).time.effort.flag).toMatch(/3 sessions in a row felt 9 or more out of 10/);
	expect(hardStretch([hard[0], run(9, d(4)), hard[2]])).toBeNull();
	expect(hardStretch([hard[0], hard[1], run(8, d(3), { rpe: 8 })])).toBeNull();
	expect(hardStretch([...hard, run(4, d(2), { rpe: 9 })])).toMatchObject({ n: 4, end: d(2) });
});

test('the flag looks only at the range', () => {
	const old = [1, 2, 3].map((n) => run(n, addDays(thisMonday, -100 - n), { rpe: 10 }));
	const v = progressView(load({ finished: [...old, run(9, addDays(thisMonday, -3), { rpe: 5 })], first: addDays(thisMonday, -103) }), q(''), null);
	expect(v.time.effort.flag).toBe('');
});

const hang = (date: string, o: Partial<DatedSet> = {}) =>
	({ run: 'r1', local_date: date, exercise: 'hang', name: 'Max hang', kind: 'timed_reps', tags: [], step: 's', number: 1, reps: 1, seconds: 10, rep_seconds: null, weight_kg: null, ...o }) as DatedSet;

test('time under tension is the hang seconds done in each week, in minutes', () => {
	const mon = addDays(thisMonday, -7);
	const sets = [
		hang(mon, { reps: 6, seconds: 10 }),
		hang(mon, { number: 2, rep_seconds: [10, 5], reps: null, seconds: null }),
		hang(addDays(mon, 1), { exercise: 'squat', name: 'Squat', kind: 'reps_and_sets', reps: 5, seconds: null }),
		hang(thisMonday, { reps: 3, seconds: 20 })
	];
	const v = progressView(load({ sets }), q('view=strength'), null);
	expect(v.tension?.minutes.slice(8)).toEqual([1.3, 1]);
	expect(v.tension?.total).toBe(2.3);
	expect(progressView(load({ sets }), q(''), { key: '10w', i: 9 }).tension?.total).toBe(1);
	expect(progressView(load({ sets: [sets[2]] }), q(''), null).tension).toBeNull();
});

test('a hang with sides that differ draws left and right; equal sides draw one line', () => {
	const d = (n: number) => addDays(thisMonday, -n);
	const side = (date: string, run: string, left: number, right: number) => [
		hang(date, { run, number: 1, seconds: left }),
		hang(date, { run, number: 2, seconds: right })
	];
	const sets = [...side(d(14), 'a', 10, 8), ...side(d(7), 'b', 10, 10)];
	const v = progressView(load({ sets, sides: { hang: 'alternate' } }), q(''), null);
	expect(v.strength[0].lift.sides).toEqual({ left: [10, 10], right: [8, 10] });
	expect(progressView(load({ sets: side(d(7), 'b', 10, 10), sides: { hang: 'alternate' } }), q(''), null).strength[0].lift.sides).toBeNull();
	expect(progressView(load({ sets, sides: { hang: 'none' } }), q(''), null).strength[0].lift.sides).toBeNull();
});

test('tries fall in zones against the hardest send in the 8 weeks before the week', () => {
	const d = (n: number) => addDays(thisMonday, -n);
	const climbs = [
		climb(d(7), { grade: '6c' }),
		climb(d(7), { grade: '6b', sent: false, goes: ['attempt', 'attempt'] }),
		climb(d(7), { grade: '6a' }),
		climb(d(7), { grade: null, grade_system: null, sent: false, goes: ['attempt'] })
	];
	const earlier = [climb(d(70), { grade: '6c' })];
	const v = progressView(load({ climbs, earlier }), q('view=climbs'), null);
	const [boulders] = v.zones.charts;
	// 8 weeks back of the first week holds the 6c; the first week sees nothing.
	expect(boulders.limit[8]).toBe(0);
	expect(boulders.plain[0]).toBe(0);
	const first = progressView(load({ climbs: [climb(d(63), { grade: '6a' })], earlier }), q(''), null).zones.charts[0];
	expect([first.limit[0], first.hard[0], first.easy[0]]).toEqual([0, 0, 1]);
	const own = progressView(load({ climbs: [...climbs, climb(d(14), { grade: '6c' })] }), q(''), null).zones.charts[0];
	expect([own.limit[8], own.hard[8], own.easy[8], own.plain[8]]).toEqual([1, 2, 1, 1]);
	expect(own.plain[7]).toBe(1);
});

test('a week with no send before it, and a discipline with no climbs, have no zones', () => {
	const none = progressView(load(), q(''), null).zones;
	expect(none.charts).toEqual([]);
	const only = progressView(load({ climbs: [climb(addDays(thisMonday, -7), { grade: '6a' })] }), q(''), null).zones;
	expect(only.charts.map((c) => c.label)).toEqual(['Boulders']);
	expect(only.charts[0].plain[8]).toBe(1);
	expect(only.top).toBe(1);
});
