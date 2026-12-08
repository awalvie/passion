import { timerPrefix } from './session';
import type { Clock } from './timeline';

// A run's clocks live in localStorage as end times, not counters, so a locked
// phone or a reload loses nothing.
export type Timers = {
	v?: number;
	rest: { endsAt: number } | null;
	timed?: Timed | null;
};

// A running timed-reps step: its clock, the blocks cut short, the weight each
// of its rows logs (right, when set, is the Right rows' own), and the time
// added to its phases. A hang skipped early is shortened to the time it was
// held. prep is the rest, by index, whose skip
// kept the prep at its end. leftAt is the clock's time when the person left
// the timer.
export type Timed = {
	step: string;
	clock: Clock;
	short: Record<number, number>;
	weight: number | null;
	right?: number | null;
	extra?: Record<number, number>;
	prep?: number;
	leftAt?: number;
};

// The shape of the stored copy. A copy of another version is dropped; one
// with no version is the old shape and is read as it is.
const version = 1;

const key = (runId: string) => `${timerPrefix}${runId}`;

export function readTimers(runId: string): Timers {
	try {
		const raw = localStorage.getItem(key(runId));
		const stored = raw ? (JSON.parse(raw) as Timers) : null;
		return stored && (stored.v === undefined || stored.v === version) ? stored : { rest: null };
	} catch {
		return { rest: null };
	}
}

export function writeTimers(runId: string, t: Timers) {
	try {
		localStorage.setItem(key(runId), JSON.stringify({ ...t, v: version }));
	} catch {
		/* the clock in memory still runs */
	}
}

export function formatClock(seconds: number): string {
	const s = Math.max(0, Math.ceil(seconds));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// sessionClock writes a session's time as m:ss, or h:mm:ss past an hour.
export function sessionClock(seconds: number): string {
	const s = Math.max(0, Math.floor(seconds));
	return s < 3600 ? formatClock(s) : `${Math.floor(s / 3600)}:${formatClock(s % 3600).padStart(5, '0')}`;
}
