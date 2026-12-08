import { expect, test } from 'vitest';
import { addDays, mondayOf } from './dates';
import type { Scale } from './grades';
import type { DatedClimb } from './progress';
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
