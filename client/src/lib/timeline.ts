import type { Sides } from './exercise';
import { loadOf } from './sideLoad';

// The timer for a timed-reps step, as pure functions of the clock. Nothing
// counts down: the phase is worked out from the time since the start, so a
// locked phone or a reload loses nothing.

export type TimedStep = {
	sets: number | null;
	reps: number | null;
	rep_seconds: number | null;
	rep_rest_seconds: number | null;
	set_rest_seconds: number | null;
	prep_seconds: number | null;
	sides: Sides;
	side_switch_seconds: number | null;
	ladder: number[] | null;
};

// A block is one side of one set. Each block logs one set row.
export type Phase = {
	kind: 'prep' | 'hang' | 'rest';
	block: number;
	set: number;
	side: 'Left' | 'Right' | null;
	rep: number;
	ms: number;
};

export type Clock = { startedAt: number; pausedAt: number | null; pausedMs: number; skipMs: number };

export function canTime(s: TimedStep): boolean {
	return Boolean((s.rep_seconds || s.ladder?.length) && s.reps && s.sets);
}

// repSeconds is how long one rep hangs. A ladder gives each rep its own time.
export function repSeconds(s: TimedStep, rep: number): number {
	return s.ladder?.[rep - 1] ?? s.rep_seconds ?? 0;
}

// A split load (right set) gives each Right block its own weight.
// timedRows are the rows of the blocks done, after the rows already logged,
// which stay as they are. A row holds the hangs its block ran: a hang skipped
// before 1 s is no rep. A ladder, or a block with a hang cut short, logs how
// long each hang was held.
export function timedRows<T>(s: TimedStep, phases: Phase[], done: number[], logged: T[], weight: number | null, right?: number | null) {
	const built = done.slice(logged.length).map((n, i) => {
		const block = logged.length + i;
		const weight_kg = loadOf({ weight, right }, block);
		const held = phases
			.filter((p) => p.block === block && p.kind === 'hang')
			.slice(0, n)
			.filter((p) => p.ms >= 1000)
			.map((p) => Math.floor(p.ms / 1000));
		if (s.ladder?.length || held.some((t) => t !== s.rep_seconds)) return { reps: held.length, seconds: null, rep_seconds: held, weight_kg };
		return { reps: held.length, seconds: s.rep_seconds, rep_seconds: null, weight_kg };
	});
	return [...logged, ...built];
}

// extra is time added to phases, by their index, as +30 s adds to a rest.
export function timeline(s: TimedStep, extra: Record<number, number> = {}): Phase[] {
	if (s.sides === 'alternate') return alternate(s, extra);
	const sides = s.sides === 'sequential' ? (['Left', 'Right'] as const) : ([null] as const);
	const reps = s.reps ?? 1;
	const out: Phase[] = [];
	const push = (p: Phase) => p.ms > 0 && out.push(p);
	let block = 0;
	push({ kind: 'prep', block: 0, set: 1, side: sides[0], rep: 1, ms: (s.prep_seconds ?? 0) * 1000 });
	for (let set = 1; set <= (s.sets ?? 1); set++) {
		for (const [i, side] of sides.entries()) {
			for (let rep = 1; rep <= reps; rep++) {
				push({ kind: 'hang', block, set, side, rep, ms: repSeconds(s, rep) * 1000 });
				const last = rep === reps;
				const lastSide = i === sides.length - 1;
				const switching = last && !lastSide;
				const rest = switching ? (s.side_switch_seconds ?? s.rep_rest_seconds) : last && lastSide ? s.set_rest_seconds : s.rep_rest_seconds;
				if (!(last && lastSide && set === s.sets)) push({ kind: 'rest', block, set, side, rep, ms: (rest ?? 0) * 1000 });
			}
			block++;
		}
	}
	return withExtra(out, extra);
}

const withExtra = (out: Phase[], extra: Record<number, number>) => out.map((p, i) => (extra[i] ? { ...p, ms: p.ms + extra[i] } : p));

// The short prep before the second arm of an alternating pair, on top of the
// switch time.
const ALTERNATE_PREP_MS = 3000;

// alternate hangs Left, then Right, rep by rep: the other arm's hang is the
// rest. Each set still logs a Left block and a Right block.
function alternate(s: TimedStep, extra: Record<number, number>): Phase[] {
	const reps = s.reps ?? 1;
	const sets = s.sets ?? 1;
	const out: Phase[] = [];
	const push = (p: Phase) => p.ms > 0 && out.push(p);
	push({ kind: 'prep', block: 0, set: 1, side: 'Left', rep: 1, ms: (s.prep_seconds ?? 0) * 1000 });
	for (let set = 1; set <= sets; set++) {
		const left = (set - 1) * 2;
		for (let rep = 1; rep <= reps; rep++) {
			const ms = repSeconds(s, rep) * 1000;
			push({ kind: 'hang', block: left, set, side: 'Left', rep, ms });
			push({ kind: 'rest', block: left, set, side: 'Left', rep, ms: (s.side_switch_seconds ?? 0) * 1000 });
			push({ kind: 'prep', block: left + 1, set, side: 'Right', rep, ms: ALTERNATE_PREP_MS });
			push({ kind: 'hang', block: left + 1, set, side: 'Right', rep, ms });
			const done = rep === reps;
			if (done && set === sets) continue;
			push({ kind: 'rest', block: left + 1, set, side: 'Right', rep, ms: ((done ? s.set_rest_seconds : s.rep_rest_seconds) ?? 0) * 1000 });
		}
	}
	return withExtra(out, extra);
}

export function newClock(now: number): Clock {
	return { startedAt: now, pausedAt: null, pausedMs: 0, skipMs: 0 };
}

export function togglePause(c: Clock, now: number): Clock {
	if (c.pausedAt === null) return { ...c, pausedAt: now };
	return { ...c, pausedAt: null, pausedMs: c.pausedMs + now - c.pausedAt };
}

export function elapsed(c: Clock, now: number): number {
	return (c.pausedAt ?? now) - c.startedAt - c.pausedMs + c.skipMs;
}

// at finds the phase running at a time. index is phases.length once it is over.
export function at(phases: Phase[], ms: number): { index: number; left: number } {
	let end = 0;
	for (const [index, p] of phases.entries()) {
		end += p.ms;
		if (ms < end) return { index, left: end - ms };
	}
	return { index: phases.length, left: 0 };
}

export function startOf(phases: Phase[], index: number): number {
	return phases.slice(0, index).reduce((sum, p) => sum + p.ms, 0);
}

// skipTo is where a skip from a phase lands. A rest skipped with more than
// the prep left keeps the prep at its end, so the hang after it does not start
// while the phone is still in hand.
export function skipTo(s: TimedStep, phases: Phase[], index: number, left: number): number {
	const next = startOf(phases, index + 1);
	const prep = (s.prep_seconds ?? 0) * 1000;
	return phases[index]?.kind === 'rest' && left > prep ? next - prep : next;
}

// While the person is away from the timer, by another screen or another app,
// the clock holds just before the first hang after they left, so no hang
// starts unseen.
function nextHang(phases: Phase[], leftAt: number): number {
	return phases.findIndex((p, i) => p.kind === 'hang' && startOf(phases, i) > leftAt);
}

export function reading(phases: Phase[], c: Clock, now: number, leftAt?: number): number {
	const ms = elapsed(c, now);
	const h = leftAt === undefined ? -1 : nextHang(phases, leftAt);
	return h < 0 ? ms : Math.min(ms, startOf(phases, h) - 1);
}

// comeBack is the clock for the person's return. A clock held at a hang goes
// back to the prep before it, and prep is the rest that shows as that prep.
export function comeBack(s: TimedStep, phases: Phase[], c: Clock, now: number, leftAt: number): { clock: Clock; prep?: number } {
	const h = nextHang(phases, leftAt);
	const hold = h < 0 ? Infinity : startOf(phases, h);
	const ms = elapsed(c, now);
	if (ms < hold) return { clock: c };
	const before = phases[h - 1];
	const to = before?.kind === 'hang' ? hold : Math.max(startOf(phases, h - 1), hold - (s.prep_seconds ?? 0) * 1000);
	return { clock: { ...c, pausedMs: c.pausedMs + ms - to }, prep: to < hold && before?.kind === 'rest' ? h - 1 : undefined };
}

// jump moves the clock so it reads a later time.
export function jump(c: Clock, now: number, to: number): Clock {
	return { ...c, skipMs: c.skipMs + Math.max(0, to - elapsed(c, now)) };
}

// endSet cuts the current block short: its reps stop at the hangs done, and
// the clock moves to the rest after the block, or to the end.
export function endSet(phases: Phase[], c: Clock, now: number, short: Record<number, number>) {
	const ms = elapsed(c, now);
	const { index } = at(phases, ms);
	if (phases[index]?.kind === 'prep') return { clock: c, short };
	const block = phases[index]?.block ?? 0;
	const ended = alternating(phases, block);
	const lastHang = phases.findLastIndex((p) => ended.includes(p.block) && p.kind === 'hang');
	return {
		clock: jump(c, now, startOf(phases, lastHang + 1)),
		short: { ...short, ...Object.fromEntries(ended.map((b) => [b, hangsDone(phases, ms, b)])) }
	};
}

// alternating names the blocks that share a set with a block: its own, and for
// an alternating set the other arm's too.
function alternating(phases: Phase[], block: number): number[] {
	const set = phases.find((p) => p.block === block)?.set;
	const pair = new Set(phases.filter((p) => p.set === set && p.kind === 'hang').map((p) => p.block));
	const mine = phases.findIndex((p) => p.block === block && p.kind === 'hang');
	const other = phases.findIndex((p, i) => p.block !== block && pair.has(p.block) && p.kind === 'hang' && i > mine);
	const last = phases.findLastIndex((p) => p.block === block && p.kind === 'hang');
	return other >= 0 && other < last ? [...pair] : [block];
}

// hangsDone counts a block's hangs that ended by a time.
function hangsDone(phases: Phase[], ms: number, block: number): number {
	let end = 0;
	let n = 0;
	for (const p of phases) {
		end += p.ms;
		if (p.block === block && p.kind === 'hang' && end <= ms) n++;
	}
	return n;
}

// rows are the reps each block did by a time: every block whose hangs are
// over, and with partial the block in progress too.
export function rows(phases: Phase[], ms: number, short: Record<number, number>, partial = false): number[] {
	const blocks = new Set(phases.filter((p) => p.kind === 'hang').map((p) => p.block));
	const out: number[] = [];
	for (const block of blocks) {
		const lastHang = phases.findLastIndex((p) => p.block === block && p.kind === 'hang');
		const over = block in short || ms >= startOf(phases, lastHang + 1);
		const done = short[block] ?? hangsDone(phases, ms, block);
		if (over || (partial && done)) out.push(done);
		else break;
	}
	return out;
}
