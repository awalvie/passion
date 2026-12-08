import { expect, test } from 'vitest';
import {
	at,
	canTime,
	comeBack,
	elapsed,
	endSet,
	newClock,
	reading,
	rows,
	skipTo,
	startOf,
	timedRows,
	timeline,
	togglePause,
	type Clock,
	type TimedStep
} from './timeline';

const hang: TimedStep = {
	sets: 2,
	reps: 3,
	rep_seconds: 7,
	rep_rest_seconds: 3,
	set_rest_seconds: 60,
	prep_seconds: 5,
	sides: 'none',
	side_switch_seconds: null,
	ladder: null
};

const ladder: TimedStep = { ...hang, reps: 3, rep_seconds: null, ladder: [3, 6, 9] };

const kinds = (s: TimedStep) => timeline(s).map((p) => `${p.kind}${p.ms / 1000}`);

test('a set is hangs with rests between, and sets have a longer rest between', () => {
	expect(kinds(hang)).toStrictEqual([
		'prep5',
		'hang7', 'rest3', 'hang7', 'rest3', 'hang7', 'rest60',
		'hang7', 'rest3', 'hang7', 'rest3', 'hang7'
	]);
});

test('a ladder gives each rep of every set its own time', () => {
	expect(canTime(ladder)).toBe(true);
	expect(kinds(ladder)).toStrictEqual([
		'prep5',
		'hang3', 'rest3', 'hang6', 'rest3', 'hang9', 'rest60',
		'hang3', 'rest3', 'hang6', 'rest3', 'hang9'
	]);
});

test('a ladder cut short keeps the hangs done', () => {
	const p = timeline(ladder);
	const c: Clock = { startedAt: 0, pausedAt: null, pausedMs: 0, skipMs: 0 };
	const { clock, short } = endSet(p, c, 5000 + 3000 + 3000 + 6000 + 1000, {});
	expect(short).toStrictEqual({ 0: 2 });
	expect(rows(p, elapsed(clock, 18_000), short)).toStrictEqual([2]);
});

test('a set logs one time for every rep, and a ladder set the time of each rep done', () => {
	expect(timedRows(hang, timeline(hang), [3], [], 10)).toStrictEqual([{ reps: 3, seconds: 7, rep_seconds: null, weight_kg: 10 }]);
	expect(timedRows(ladder, timeline(ladder), [2], [], 10)).toStrictEqual([{ reps: 2, seconds: null, rep_seconds: [3, 6], weight_kg: 10 }]);
});

// Phase 3 is the second hang of the first set.
test('a ladder hang skipped early logs the time it was held', () => {
	const p = timeline(ladder, { 3: -4000 });
	expect(timedRows(ladder, p, [3], [], null)[0].rep_seconds).toStrictEqual([3, 2, 9]);
});

// Phase 1 is the first hang, 7 s, skipped after 2 s.
test('a hang skipped early logs the time it was held, and the others their full time', () => {
	expect(timedRows(hang, timeline(hang, { 1: -5000 }), [3], [], null)[0]).toMatchObject({
		reps: 3,
		seconds: null,
		rep_seconds: [2, 7, 7]
	});
});

test('a hang skipped before 1 s is no rep', () => {
	expect(timedRows(ladder, timeline(ladder, { 3: -6000 }), [3], [], null)[0]).toMatchObject({ reps: 2, rep_seconds: [3, 9] });
	expect(timedRows(hang, timeline(hang, { 3: -7000 }), [3], [], null)[0]).toMatchObject({ reps: 2, seconds: 7 });
});

test('rows already logged stay as they are', () => {
	const kept = { reps: 2, seconds: null, rep_seconds: [3, 9], weight_kg: null };
	const out = timedRows(ladder, timeline(ladder), [2, 3], [kept], null);
	expect(out[0]).toBe(kept);
	expect(out[1]).toMatchObject({ reps: 3, rep_seconds: [3, 6, 9] });
});

const phaseList = (s: TimedStep) => timeline(s).map((p) => `${p.kind} ${p.side ?? '-'} b${p.block} s${p.set} r${p.rep} ${p.ms / 1000}`);

test('sequential does all reps on the left, then the right, as two blocks, with the switch time between', () => {
	const s: TimedStep = { ...hang, sets: 2, reps: 2, sides: 'sequential', side_switch_seconds: 12, set_rest_seconds: 60 };
	expect(phaseList(s)).toStrictEqual([
		'prep Left b0 s1 r1 5',
		'hang Left b0 s1 r1 7',
		'rest Left b0 s1 r1 3',
		'hang Left b0 s1 r2 7',
		'rest Left b0 s1 r2 12',
		'hang Right b1 s1 r1 7',
		'rest Right b1 s1 r1 3',
		'hang Right b1 s1 r2 7',
		'rest Right b1 s1 r2 60',
		'hang Left b2 s2 r1 7',
		'rest Left b2 s2 r1 3',
		'hang Left b2 s2 r2 7',
		'rest Left b2 s2 r2 12',
		'hang Right b3 s2 r1 7',
		'rest Right b3 s2 r1 3',
		'hang Right b3 s2 r2 7'
	]);
});

test('a sequential switch with no time of its own uses the rep rest', () => {
	const s: TimedStep = { ...hang, sets: 1, reps: 1, sides: 'sequential', prep_seconds: 0 };
	expect(phaseList(s)).toStrictEqual(['hang Left b0 s1 r1 7', 'rest Left b0 s1 r1 3', 'hang Right b1 s1 r1 7']);
});

test('alternate does a Left rep, then a Right rep, with a short prep for the second arm', () => {
	const s: TimedStep = { ...hang, sets: 2, reps: 2, sides: 'alternate', rep_rest_seconds: 20, set_rest_seconds: 60 };
	expect(phaseList(s)).toStrictEqual([
		'prep Left b0 s1 r1 5',
		'hang Left b0 s1 r1 7',
		'prep Right b1 s1 r1 3',
		'hang Right b1 s1 r1 7',
		'rest Right b1 s1 r1 20',
		'hang Left b0 s1 r2 7',
		'prep Right b1 s1 r2 3',
		'hang Right b1 s1 r2 7',
		'rest Right b1 s1 r2 60',
		'hang Left b2 s2 r1 7',
		'prep Right b3 s2 r1 3',
		'hang Right b3 s2 r1 7',
		'rest Right b3 s2 r1 20',
		'hang Left b2 s2 r2 7',
		'prep Right b3 s2 r2 3',
		'hang Right b3 s2 r2 7'
	]);
});

test('an alternate switch time sits before that prep', () => {
	const s: TimedStep = { ...hang, sets: 1, reps: 1, sides: 'alternate', side_switch_seconds: 4, prep_seconds: 0 };
	expect(phaseList(s)).toStrictEqual(['hang Left b0 s1 r1 7', 'rest Left b0 s1 r1 4', 'prep Right b1 s1 r1 3', 'hang Right b1 s1 r1 7']);
});

test('alternate logs a Left and a Right row for each set', () => {
	const s: TimedStep = { ...hang, sets: 1, reps: 2, sides: 'alternate' };
	const p = timeline(s);
	expect(rows(p, 10 ** 9, {})).toStrictEqual([2, 2]);
	expect(timedRows(s, p, [2, 2], [], null)).toHaveLength(2);
});

test('end set on an alternate set cuts both arms', () => {
	const s: TimedStep = { ...hang, sets: 1, reps: 3, sides: 'alternate', prep_seconds: 0 };
	const p = timeline(s);
	const c: Clock = { startedAt: 0, pausedAt: null, pausedMs: 0, skipMs: 0 };
	const now = 7000 + 3000 + 7000 + 3000 + 7000 + 3000 + 2000;
	const { short } = endSet(p, c, now, {});
	expect(short).toStrictEqual({ 0: 2, 1: 1 });
});

test('a phase with no time is left out', () => {
	expect(kinds({ ...hang, sets: 1, reps: 2, prep_seconds: null, rep_rest_seconds: 0 })).toStrictEqual(['hang7', 'hang7']);
});

test('the clock leaves out pauses and adds skips', () => {
	const c: Clock = { startedAt: 1000, pausedAt: null, pausedMs: 500, skipMs: 2000 };
	expect(elapsed(c, 11_000)).toBe(11_500);
	expect(elapsed({ ...c, pausedAt: 6000 }, 99_000)).toBe(6500);
});

test('a pause stops the clock until it is resumed', () => {
	const paused = togglePause(newClock(0), 4000);
	expect(elapsed(paused, 60_000)).toBe(4000);
	expect(elapsed(togglePause(paused, 10_000), 11_000)).toBe(5000);
});

test('at finds the phase and the time left in it', () => {
	const p = timeline(hang);
	expect(at(p, 0)).toStrictEqual({ index: 0, left: 5000 });
	expect(at(p, 6000)).toStrictEqual({ index: 1, left: 6000 });
	expect(at(p, 10 ** 9).index).toBe(p.length);
});

test('rows count each finished block, and the one in progress only when asked', () => {
	const p = timeline(hang);
	expect(rows(p, 5000 + 7000, {})).toStrictEqual([]);
	expect(rows(p, 5000 + 7000, {}, true)).toStrictEqual([1]);
	expect(rows(p, 5000 + 27_000, {})).toStrictEqual([3]);
	expect(rows(p, 10 ** 9, {})).toStrictEqual([3, 3]);
});

test('end set during prep changes nothing', () => {
	const p = timeline(hang);
	const c: Clock = { startedAt: 0, pausedAt: null, pausedMs: 0, skipMs: 0 };
	expect(endSet(p, c, 1000, {})).toStrictEqual({ clock: c, short: {} });
});

test('end set keeps the hangs done and moves to the rest after the set', () => {
	const p = timeline(hang);
	const c: Clock = { startedAt: 0, pausedAt: null, pausedMs: 0, skipMs: 0 };
	const { clock, short } = endSet(p, c, 5000 + 7000 + 1000, {});
	expect(short).toStrictEqual({ 0: 1 });
	expect(p[at(p, elapsed(clock, 13_000)).index].ms).toBe(60_000);
	expect(rows(p, elapsed(clock, 13_000), short)).toStrictEqual([1]);
});

test('extra time lengthens the phase it was added to', () => {
	const p = timeline({ ...hang, sets: 1, reps: 2 }, { 2: 30_000 });
	expect(p.map((x) => `${x.kind}${x.ms / 1000}`)).toStrictEqual(['prep5', 'hang7', 'rest33', 'hang7']);
});

test('a skipped rest keeps the prep at its end, and a second skip goes to the hang', () => {
	const p = timeline(hang);
	expect(p[6].kind).toBe('rest');
	expect(skipTo(hang, p, 6, 50_000)).toBe(startOf(p, 7) - 5000);
	expect(skipTo(hang, p, 6, 5000)).toBe(startOf(p, 7));
	expect(skipTo(hang, p, 2, 3000)).toBe(startOf(p, 3));
	expect(skipTo(hang, p, 0, 4000)).toBe(startOf(p, 1));
	expect(skipTo({ ...hang, prep_seconds: null }, p, 6, 50_000)).toBe(startOf(p, 7));
});

test('away from the timer, the clock holds at the next hang, and coming back runs the prep first', () => {
	const p = timeline(hang);
	const c = newClock(0);
	expect(reading(p, c, 50_000, 33_000)).toBe(50_000);
	expect(reading(p, c, 200_000, 33_000)).toBe(91_999);
	expect(reading(p, c, 30_000, 20_000)).toBe(24_999);
	expect(comeBack(hang, p, c, 50_000, 33_000)).toStrictEqual({ clock: c });
	const back = comeBack(hang, p, c, 200_000, 33_000);
	expect(elapsed(back.clock, 200_000)).toBe(87_000);
	expect(back.prep).toBe(6);
	const short = comeBack(hang, p, c, 100_000, 13_000);
	expect(elapsed(short.clock, 100_000)).toBe(12_000);
	expect(short.prep).toBe(2);
	const start = comeBack(hang, p, c, 100_000, 2000);
	expect(elapsed(start.clock, 100_000)).toBe(0);
	expect(start.prep).toBeUndefined();
});

test('a split load logs Left blocks with one weight and Right blocks with the other', () => {
	const s: TimedStep = { ...hang, sets: 2, reps: 1, sides: 'sequential' };
	const p = timeline(s);
	const out = timedRows(s, p, [1, 1, 1, 1], [], 5, 7.5);
	expect(out.map((r) => r.weight_kg)).toStrictEqual([5, 7.5, 5, 7.5]);
	expect(timedRows(s, p, [1, 1], [], 5).map((r) => r.weight_kg)).toStrictEqual([5, 5]);
});
