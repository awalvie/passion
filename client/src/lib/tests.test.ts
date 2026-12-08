import { expect, test } from 'vitest';
import { lastBodyweight, maxFor, noBodyweightText, noMaxText, stale, targetLoad, targetText, testRows, valid, value, weeksSince, type TestSet } from './tests';

let n = 0;
const set = (o: Partial<TestSet>): TestSet => ({
	run: 'r1',
	local_date: '2026-03-01',
	name: 'Test: Max Hang',
	kind: 'timed_reps',
	exercise: 'e1',
	step: 's1',
	number: ++n,
	test: 'load',
	reps: null,
	seconds: null,
	rep_seconds: null,
	weight_kg: null,
	planned_seconds: 7,
	planned_reps: 1,
	bodyweight_kg: 70,
	bodyweight_date: '2026-03-01',
	...o
});
const hang = (kg: number, secs: number, o: Partial<TestSet> = {}) => set({ weight_kg: kg, rep_seconds: [secs], reps: 1, ...o });

test('a hang let go early is not a result', () => {
	expect(valid(hang(30, 7))).toBe(true);
	expect(valid(hang(40, 4))).toBe(false);
	expect(valid(set({ weight_kg: 40 }))).toBe(false);
});

test('a load test takes the heaviest valid set, as a share of body weight, with the total beside it', () => {
	const [row] = testRows([hang(20, 7), hang(30, 7), hang(40, 3)], () => false);
	expect(row.unit).toBe('pct');
	expect(row.results).toHaveLength(1);
	expect(row.results[0].a).toMatchObject({ added: 30, total: 100, pct: 142.9 });
	expect(value(row.results[0].a, row.unit)).toBe(142.9);
});

test('a hang at body weight counts as 0 added, and assistance as below it', () => {
	const [row] = testRows([hang(-10, 7, { bodyweight_kg: 80 })], () => false);
	expect(row.results[0].a).toMatchObject({ added: -10, total: 70, pct: 87.5 });
	const [flat] = testRows([set({ rep_seconds: [7], reps: 1 })], () => false);
	expect(flat.results[0].a.added).toBe(0);
});

test('with no body weight the result is the added load only', () => {
	const [row] = testRows([hang(25, 7, { bodyweight_kg: null, bodyweight_date: null })], () => false);
	expect(row.unit).toBe('kg');
	expect(row.results[0].a).toMatchObject({ added: 25, total: null, pct: null });
	expect(value(row.results[0].a, row.unit)).toBe(25);
});

test('a reps test takes the most reps in one set', () => {
	const rep = (reps: number, run = 'r1') =>
		set({
			test: 'reps',
			run,
			reps,
			planned_seconds: null,
			planned_reps: null,
			exercise: 'e2',
			name: 'Test: Max Pull-Ups',
			bodyweight_kg: null
		});
	const [row] = testRows(
		[rep(9), rep(12), rep(0), rep(14, 'r2')].map((s, i) => ({
			...s,
			local_date: i === 3 ? '2026-04-01' : '2026-03-01'
		})),
		() => false
	);
	expect(row.unit).toBe('reps');
	expect(row.results.map((r) => r.a.reps)).toStrictEqual([12, 14]);
});

test('a run with no valid set gives no result', () => {
	expect(testRows([hang(40, 2)], () => false)).toStrictEqual([]);
});

test('a one-arm test reads left from the first row of each pair and right from the second', () => {
	const rows = [
		hang(10, 5, { planned_seconds: 5 }),
		hang(8, 5, { planned_seconds: 5 }),
		hang(14, 5, { planned_seconds: 5 }),
		hang(12, 5, { planned_seconds: 5 })
	];
	const [row] = testRows(rows, () => true);
	expect(row.sided).toBe(true);
	expect(row.results[0].a.added).toBe(14);
	expect(row.results[0].b!.added).toBe(12);
});

test('a test keeps its runs in the order the sets came', () => {
	const [row] = testRows([hang(20, 7, { run: 'a', local_date: '2026-01-01' }), hang(30, 7, { run: 'b', local_date: '2026-02-01' })], () => false);
	expect(row.results.map((r) => r.run)).toStrictEqual(['a', 'b']);
});

test('weeks since and stale', () => {
	expect(weeksSince('2026-03-01', '2026-03-30')).toBe(4);
	expect(stale('2026-03-01', '2026-03-28')).toBe(false);
	expect(stale('2026-03-01', '2026-03-29')).toBe(true);
});

test('the last body weight is the newest finished run that has one', () => {
	expect(
		lastBodyweight([
			{ finished_at: null, bodyweight_kg: 99 },
			{ finished_at: 'x', bodyweight_kg: null },
			{ finished_at: 'x', bodyweight_kg: 71 },
			{ finished_at: 'x', bodyweight_kg: 65 }
		])
	).toBe(71);
	expect(lastBodyweight([])).toBeNull();
});

// A one-arm hang is a Left row then a Right row.
const arm = (l: number, r: number, o: Partial<TestSet> = {}) => [
	hang(l, 5, { exercise: 'e9', step: 'sa', planned_seconds: 5, ...o }),
	hang(r, 5, { exercise: 'e9', step: 'sa', planned_seconds: 5, ...o })
];
const sidedOnly = (id: string) => id === 'e9';

test('maxFor takes the newest result, not the best', () => {
	const best = hang(60, 7, { run: 'r1', local_date: '2026-01-01' });
	const fresh = hang(30, 7, { run: 'r2', local_date: '2026-03-01', bodyweight_kg: 80 });
	expect(maxFor([best, fresh], () => false, false)).toStrictEqual({
		state: 'ok',
		a: { total: 110, bodyweight: 80 },
		b: null
	});
});

test('a two-arm step ignores a sided test, and the reverse', () => {
	const sets = [hang(30, 7, { local_date: '2026-01-01' }), ...arm(10, 12, { run: 'r2', local_date: '2026-03-01' })];
	expect(maxFor(sets, sidedOnly, false)).toMatchObject({ state: 'ok', a: { total: 100 } });
	expect(maxFor(sets, sidedOnly, true)).toMatchObject({ state: 'ok', a: { total: 80 }, b: { total: 82 } });
	expect(maxFor(arm(10, 12), sidedOnly, false)).toStrictEqual({ state: 'none' });
	expect(maxFor([hang(30, 7)], sidedOnly, true)).toStrictEqual({ state: 'none' });
});

test('a sided result with one side missing gives no max', () => {
	const left = hang(10, 5, { exercise: 'e9', step: 'sa', planned_seconds: 5 });
	const right = hang(12, 2, { exercise: 'e9', step: 'sa', planned_seconds: 5 });
	expect(maxFor([left, right], sidedOnly, true)).toStrictEqual({ state: 'none' });
});

test('a result with no body weight is a max waiting for one', () => {
	expect(maxFor([hang(30, 7, { bodyweight_kg: null })], () => false, false)).toStrictEqual({ state: 'noweight' });
	expect(maxFor([], () => false, false)).toStrictEqual({ state: 'none' });
});

test('targetLoad rounds to the half kilo and finds the load to add', () => {
	expect(targetLoad({ state: 'ok', a: { total: 120, bodyweight: 80 }, b: null }, 80, null)).toStrictEqual({
		pct: 80,
		sided: false,
		a: { total: 96, added: 16 },
		b: null
	});
	expect(targetLoad({ state: 'ok', a: { total: 101, bodyweight: 70 }, b: null }, 80, null).a).toStrictEqual({ total: 81, added: 11 });
});

test('targetLoad can ask for less than body weight', () => {
	expect(targetLoad({ state: 'ok', a: { total: 80, bodyweight: 64 }, b: null }, 60, null).a).toStrictEqual({ total: 48, added: -16 });
});

test("targetLoad reads against today's body weight over the test's", () => {
	expect(targetLoad({ state: 'ok', a: { total: 120, bodyweight: 80 }, b: null }, 80, 78).a.added).toBe(18);
});

test('targetLoad gives one load for equal sides and two for unequal', () => {
	const same = targetLoad({ state: 'ok', a: { total: 80, bodyweight: 70 }, b: { total: 80, bodyweight: 70 } }, 50, null);
	expect(same).toMatchObject({ sided: true, a: { total: 40, added: -30 }, b: null });
	const diff = targetLoad({ state: 'ok', a: { total: 80, bodyweight: 70 }, b: { total: 70, bodyweight: 70 } }, 50, null);
	expect(diff).toMatchObject({ a: { added: -30 }, b: { total: 35, added: -35 } });
});

test('the line names the share, the max and the load in the glossary words', () => {
	const ok = (total: number, bodyweight: number) => ({ state: 'ok' as const, a: { total, bodyweight }, b: null });
	expect(targetText(targetLoad(ok(80, 64), 85, null))).toBe('85% of your max hang: 68 kg total load, 4 kg added');
	expect(targetText(targetLoad(ok(80, 64), 60, null))).toBe('60% of your max hang: 48 kg total load, 16 kg taken off');
	expect(targetText(targetLoad(ok(80, 64), 80, null))).toBe('80% of your max hang: 64 kg total load, no added load');
	const sided = (a: number, b: number) => ({ state: 'ok' as const, a: { total: a, bodyweight: 70 }, b: { total: b, bodyweight: 70 } });
	expect(targetText(targetLoad(sided(70, 70), 90, null))).toBe('90% of your one-arm max: 63 kg total load, 7 kg taken off');
	expect(targetText(targetLoad(sided(70, 74), 90, null))).toBe('90% of your one-arm max: L 7 kg / R 3.5 kg taken off');
	expect(targetText(targetLoad(sided(80, 72), 90, null))).toBe('90% of your one-arm max: L 2 kg added / R 5 kg taken off');
	expect(noMaxText(false)).toBe('No max hang test yet. Load by feel.');
	expect(noMaxText(true)).toBe('No one-arm max test yet. Load by feel.');
	expect(noBodyweightText).toBe('Add your body weight to this session to see a target.');
});

test('a reps test on a timer takes the hangs held as its reps', () => {
	const rep = (reps: number) =>
		set({
			test: 'reps',
			exercise: 'e3',
			reps,
			rep_seconds: Array(reps).fill(7),
			planned_seconds: 7,
			planned_reps: 40,
			bodyweight_kg: null
		});
	const [row] = testRows([rep(18)], () => false);
	expect(row.results[0].a.reps).toBe(18);
});

test('targetLoad rounds a quarter kilo the same way above and below zero', () => {
	const up = targetLoad({ state: 'ok', a: { total: 80, bodyweight: 70 }, b: null }, 100, 78.75).a.added;
	const down = targetLoad({ state: 'ok', a: { total: 80, bodyweight: 70 }, b: null }, 100, 81.25).a.added;
	expect(Math.abs(up)).toBe(Math.abs(down));
});

test('targetLoad total is body weight plus the added load', () => {
	const t = targetLoad({ state: 'ok', a: { total: 100, bodyweight: 70 }, b: null }, 80, 70.3).a;
	expect(t.added).toBe(9.5);
	expect(t.total).toBeCloseTo(79.8);
});
