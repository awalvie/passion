import { beforeEach, expect, test, vi } from 'vitest';
import type { Exercise } from './exercise';
import type { Run, RunChoice, RunStep } from './run';
import { stepsOf, toRunBody } from './run';
import { toStep } from './template';

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
const sheet = vi.hoisted(() => ({ answer: 'ok' as string, ask: vi.fn() }));
vi.mock('./confirm.svelte', () => ({
	confirmSheet: async (a: unknown) => (sheet.ask(a), sheet.answer === 'ok'),
	askSheet: async (a: unknown) => (sheet.ask(a), sheet.answer)
}));

// Items live as own properties, as in a browser, so Object.keys lists them.
class MemoryStorage {
	[k: string]: unknown;
	getItem(k: string): string | null {
		return Object.hasOwn(this, k) ? String(this[k]) : null;
	}
	setItem(k: string, v: string) {
		this[k] = String(v);
	}
	removeItem(k: string) {
		delete this[k];
	}
}

const exercise = (id: string, name: string): Exercise => ({
	id,
	shipped: true,
	private: false,
	name,
	kind: 'reps_and_sets',
	notes: null,
	source: null,
	tags: [],
	sets: 3,
	reps: 5,
	set_rest_seconds: 120,
	rep_seconds: null,
	rep_rest_seconds: null,
	prep_seconds: null,
	duration_seconds: null,
	sides: 'none',
	side_switch_seconds: null,
	test: null,
	target_pct: null,
	ladder: null,
	media: [],
	retired_at: null
});

const pullUp = exercise('ex-pull', 'Pull-up');
const dip = exercise('ex-dip', 'Dip');
const row = exercise('ex-row', 'Row');

const step = (id: string, e: Exercise): RunStep => ({
	...toStep(e),
	id,
	status: null,
	run_notes: null,
	elapsed_seconds: null
});

const choice = (id: string, pick: number, options: Exercise[]): RunChoice => ({
	id,
	name: 'Pull',
	notes: null,
	pick,
	options: options.map(toStep),
	skipped: false
});

function newRun(): Run {
	return {
		id: 'run-1',
		template: null,
		scheduled: null,
		name: 'Strength',
		plan: null,
		sections: [
			{ name: 'Warm-up', notes: null, items: [{ step: step('s1', pullUp) }] },
			{
				name: 'Main',
				notes: null,
				items: [
					{ step: step('s2', dip) },
					{ choice: choice('c1', 3, [pullUp, dip, row]) },
					{ choice: choice('c2', 1, [row]) }
				]
			}
		],
		started_at: '2026-10-01T08:00:00Z',
		timezone: 'Europe/Oslo',
		local_date: '2026-10-01',
		finished_at: null,
		elapsed_seconds: null,
		bodyweight_kg: null,
		place: null,
		notes: null,
		revision: 1,
		sets: [],
		climbs: [],
		sleep: null,
		energy: null,
		rpe: null,
		focus: null,
		setting: null,
		went_well: null,
		next_focus: null
	};
}

const bodyUrl = '/api/v1/runs/run-1';

function online() {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit) =>
			init.method === 'GET' && url === bodyUrl ? Response.json(newRun()) : new Response(null, { status: 204 })
		)
	);
}

function offline() {
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => {
			throw new TypeError('fetch failed');
		})
	);
}

// A fresh import is a reload: the open run starts empty and only what the
// phone stored comes back.
async function openFresh() {
	vi.resetModules();
	const { openRun } = await import('./runState.svelte');
	await openRun.load('run-1');
	return openRun;
}

// Opens the run from the server, then loses the signal, so every change
// stays queued.
async function openOffline() {
	online();
	const openRun = await openFresh();
	offline();
	return openRun;
}

const urls = (writes: { url: string }[]) => writes.map((w) => w.url);
const stored = () => JSON.parse(localStorage.getItem('passion-pending:run-1')!);
const items = (r: Run, section: number) => r.sections[section].items;

beforeEach(() => {
	vi.unstubAllGlobals();
	vi.stubGlobal('localStorage', new MemoryStorage());
	vi.stubGlobal('addEventListener', vi.fn());
	vi.stubGlobal('document', { addEventListener: vi.fn(), visibilityState: 'visible' });
});

test('removeStep drops the step and the set write still queued for it', async () => {
	const openRun = await openOffline();
	openRun.setSets(openRun.step('s1')!, [{ reps: 5, seconds: null, weight_kg: 10 }]);
	expect(urls(openRun.writes)).toContain(`${bodyUrl}/steps/s1/sets`);

	openRun.removeStep('s1');

	expect(items(openRun.run!, 0)).toStrictEqual([]);
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl]);
	expect(urls(stored().writes)).toStrictEqual([bodyUrl]);
	expect(openRun.writes[0].body).toMatchObject({ sections: [{ items: [] }, { name: 'Main' }] });
});

test('removeStep keeps the set writes of other steps', async () => {
	const openRun = await openOffline();
	openRun.setSets(openRun.step('s2')!, [{ reps: 5, seconds: null, weight_kg: null }]);

	openRun.removeStep('s1');

	expect(urls(openRun.writes).sort()).toStrictEqual([bodyUrl, `${bodyUrl}/steps/s2/sets`]);
});

test('unlog to no sets reopens the step and marks it not done', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s1')!;
	openRun.setSets(s, [{ reps: 5, seconds: null, weight_kg: null }]);
	openRun.finish(s);

	openRun.unlog(s, []);

	expect(s.status).toBeNull();
	expect(s.elapsed_seconds).toBeNull();
	expect(openRun.run!.sets.filter((x) => x.step === 's1')).toStrictEqual([]);
});

test('removeSet drops a done set and lowers the planned count', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s1')!;
	openRun.setSets(s, [
		{ reps: 5, seconds: null, weight_kg: 10 },
		{ reps: 4, seconds: null, weight_kg: 12 }
	]);

	openRun.removeSet(s, 0, 3);

	expect(s.sets).toBe(2);
	expect(openRun.run!.sets.filter((x) => x.step === 's1').map((x) => [x.number, x.reps])).toStrictEqual([[1, 4]]);
});

test('unlog to some sets keeps the step done, reopens it and queues the body before the sets', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s1')!;
	const two = [
		{ reps: 5, seconds: null, weight_kg: 10 },
		{ reps: 4, seconds: null, weight_kg: 12 }
	];
	openRun.setSets(s, two);
	s.elapsed_seconds = 30;

	openRun.unlog(s, two.slice(0, 1));

	expect(s.status).toBe('done');
	expect(s.elapsed_seconds).toBeNull();
	expect(openRun.run!.sets.filter((x) => x.step === 's1').map((x) => x.reps)).toStrictEqual([5]);
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl, `${bodyUrl}/steps/s1/sets`]);
});

test('unlog to no sets reaches the server as a null status in the body, then an empty set list', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s1')!;
	openRun.setSets(s, [{ reps: 5, seconds: null, weight_kg: null }]);
	openRun.unlog(s, []);

	const sent: [string, unknown][] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit) => {
			sent.push([url, init.body ? JSON.parse(String(init.body)) : null]);
			return new Response(null, { status: 204 });
		})
	);
	await openRun.settle();

	expect(sent.map(([u]) => u)).toStrictEqual([bodyUrl, `${bodyUrl}/steps/s1/sets`]);
	expect((sent[0][1] as Run).sections[0].items[0].step).toMatchObject({ id: 's1', status: null });
	expect(sent[1][1]).toStrictEqual({ sets: [] });
});

test('removeSet on a per-side step drops both rows of that set and renumbers the rest', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s1')!;
	s.sides = 'sequential';
	s.sets = 3;
	const row = (reps: number) => ({ reps, seconds: null, weight_kg: null });
	openRun.setSets(s, [row(1), row(2), row(3), row(4)]);

	openRun.removeSet(s, 0, 3);

	expect(s.sets).toBe(2);
	expect(openRun.run!.sets.filter((x) => x.step === 's1').map((x) => [x.number, x.reps])).toStrictEqual([
		[1, 3],
		[2, 4]
	]);
});

test('removeSet on a set not logged writes no sets and keeps the logged ones', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s1')!;
	s.sets = 3;
	openRun.setSets(s, [{ reps: 5, seconds: null, weight_kg: null }]);
	openRun.writes = [];

	openRun.removeSet(s, 2, 3);

	expect(s.sets).toBe(2);
	expect(s.status).toBe('done');
	expect(openRun.run!.sets.filter((x) => x.step === 's1')).toHaveLength(1);
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl]);
});

test('removeSet of the only logged set reopens the step and marks it not done', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s1')!;
	openRun.setSets(s, [{ reps: 5, seconds: null, weight_kg: null }]);
	s.elapsed_seconds = 30;

	openRun.removeSet(s, 0, 3);

	expect(s.status).toBeNull();
	expect(s.elapsed_seconds).toBeNull();
	expect(openRun.run!.sets.filter((x) => x.step === 's1')).toStrictEqual([]);
	expect(openRun.writes.find((w) => w.url === `${bodyUrl}/steps/s1/sets`)!.body).toStrictEqual({ sets: [] });
});

test('addSet from a count adds a set to what the page shows', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s1')!;
	s.sets = null;

	openRun.addSet(s, 1);

	expect(s.sets).toBe(2);
});

test('addStep puts the exercise at the end of the section it is given', async () => {
	const openRun = await openOffline();

	openRun.addStep(row, 0);

	const added = items(openRun.run!, 0)[1].step!;
	expect(items(openRun.run!, 0)).toHaveLength(2);
	expect(added).toMatchObject({ exercise: 'ex-row', name: 'Row', status: null, elapsed_seconds: null });
	expect(added.id).not.toBe('s1');
	expect(items(openRun.run!, 1)).toHaveLength(3);
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl]);
});

test('addStep with no section given uses the last one', async () => {
	const openRun = await openOffline();

	openRun.addStep(row);

	expect(items(openRun.run!, 0)).toHaveLength(1);
	expect(items(openRun.run!, 1).at(-1)!.step!.exercise).toBe('ex-row');
});

const order = (r: Run) => r.sections.map((s) => s.items.map((it) => it.step?.id ?? it.choice!.id));

test('moveStep puts the step at the place given and saves the body', async () => {
	const openRun = await openOffline();

	openRun.moveStep('s1', 1, 2);

	expect(order(openRun.run!)).toStrictEqual([[], ['s2', 'c1', 's1', 'c2']]);
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl]);
});

test('shiftStep moves past a choice as one place', async () => {
	const openRun = await openOffline();

	openRun.shiftStep('s2', 1);

	expect(order(openRun.run!)).toStrictEqual([['s1'], ['c1', 's2', 'c2']]);
});

test('shiftStep over the edge of a section moves into the next one', async () => {
	const openRun = await openOffline();

	openRun.shiftStep('s2', -1);
	expect(order(openRun.run!)).toStrictEqual([['s1', 's2'], ['c1', 'c2']]);

	openRun.shiftStep('s1', 1);
	openRun.shiftStep('s1', 1);
	expect(order(openRun.run!)).toStrictEqual([['s2'], ['s1', 'c1', 'c2']]);
});

test('shiftStep goes into an empty section next to it', async () => {
	const openRun = await openOffline();
	openRun.addSection('Cool-down');

	openRun.shiftStep('s2', -1);
	openRun.shiftStep('s1', 1);
	openRun.shiftStep('s1', 1);
	openRun.shiftStep('s1', 1);
	openRun.shiftStep('s1', 1);
	openRun.shiftStep('s1', 1);

	expect(order(openRun.run!)).toStrictEqual([['s2'], ['c1', 'c2'], ['s1']]);
});

test('dropStep counts the place before the step leaves it', async () => {
	const openRun = await openOffline();

	openRun.dropStep('s2', 1, 2);
	expect(order(openRun.run!)).toStrictEqual([['s1'], ['c1', 's2', 'c2']]);

	openRun.dropStep('s2', 1, 3);
	expect(order(openRun.run!)).toStrictEqual([['s1'], ['c1', 'c2', 's2']]);

	openRun.dropStep('s2', 0, 0);
	expect(order(openRun.run!)).toStrictEqual([['s2', 's1'], ['c1', 'c2']]);
});

test('dropStep on its own place writes nothing', async () => {
	const openRun = await openOffline();

	openRun.dropStep('s2', 1, 0);
	openRun.dropStep('s2', 1, 1);

	expect(openRun.writes).toStrictEqual([]);
});

test('skipChoice marks the choice skipped in the body sent, and unskipChoice offers it again', async () => {
	const openRun = await openOffline();
	const c = items(openRun.run!, 1)[1].choice!;

	openRun.skipChoice(c);
	expect(openRun.writes.at(-1)!.body).toMatchObject({ sections: [{}, { items: [{}, { choice: { id: 'c1', skipped: true } }, {}] }] });

	openRun.unskipChoice(c);
	expect(items(openRun.run!, 1)[1].choice!.skipped).toBe(false);
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl]);
});

test('skipSection skips untouched steps and open choices in one body, and keeps a step under way', async () => {
	const openRun = await openOffline();
	openRun.run!.sections[1].items.push({ step: step('s3', row) });
	openRun.setSets(openRun.step('s3')!, [{ reps: 5, weight_kg: null, seconds: null }] as never);
	openRun.writes = [];

	openRun.skipSection(1);

	const main = items(openRun.run!, 1);
	expect(main[0].step!.status).toBe('skipped');
	expect(main[1].choice!.skipped).toBe(true);
	expect(main[2].choice!.skipped).toBe(true);
	expect(main[3].step!.status).toBe('done');
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl]);
	expect(openRun.writes[0].body).toMatchObject({ sections: [{}, { items: [{ step: { id: 's2', status: 'skipped' } }, { choice: { skipped: true } }, { choice: { skipped: true } }, { step: { status: 'done' } }] }] });
});

test('unskipSection reopens skipped steps and offers skipped choices again', async () => {
	const openRun = await openOffline();
	openRun.skipSection(1);
	openRun.writes = [];

	openRun.unskipSection(1);

	const main = items(openRun.run!, 1);
	expect(main[0].step!.status).toBeNull();
	expect(main[1].choice!.skipped).toBe(false);
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl]);
	expect(openRun.writes[0].body).toMatchObject({ sections: [{}, { items: [{ step: { status: null } }, { choice: { skipped: false } }, { choice: { skipped: false } }] }] });
});

test('pick puts the chosen options in the choice place as new steps and saves the body', async () => {
	const openRun = await openOffline();
	const c = items(openRun.run!, 1)[1].choice!;

	openRun.pick('c1', [c.options[0], c.options[2]]);

	const main = items(openRun.run!, 1);
	expect(main.map((i) => i.step?.name ?? i.choice?.id)).toStrictEqual(['Dip', 'Pull-up', 'Row', 'c2']);
	expect(main[1].step!.from_choice!.id).toBe('c1');
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl]);
	expect(openRun.writes[0].body).toMatchObject({ sections: [{}, { items: [{}, { step: { name: 'Pull-up' } }, { step: { name: 'Row' } }, {}] }] });
});

test('addSection adds an empty section at the end', async () => {
	const openRun = await openOffline();

	openRun.addSection('Cool-down');

	expect(openRun.run!.sections.at(-1)).toStrictEqual({ name: 'Cool-down', notes: null, items: [] });
	expect(openRun.writes[0].body).toMatchObject({ sections: [{}, {}, { name: 'Cool-down' }] });
});

test('a change made offline survives a reload and is sent when the signal is back', async () => {
	const first = await openOffline();
	first.addSection('Cool-down');
	first.removeStep('s1');

	online();
	const fetch = globalThis.fetch as ReturnType<typeof vi.fn>;
	const openRun = await openFresh();

	expect(openRun.run!.sections.map((s) => s.name)).toStrictEqual(['Warm-up', 'Main', 'Cool-down']);
	expect(items(openRun.run!, 0)).toStrictEqual([]);
	expect(fetch.mock.calls.some(([, init]) => init.method === 'GET')).toBe(false);

	await vi.waitFor(() => expect(openRun.writes).toStrictEqual([]));
	const [url, init] = fetch.mock.calls[0];
	expect([url, init.method]).toStrictEqual([bodyUrl, 'PUT']);
	expect(JSON.parse(init.body).sections.map((s: { name: string }) => s.name)).toStrictEqual([
		'Warm-up',
		'Main',
		'Cool-down'
	]);
	expect(stored().writes).toStrictEqual([]);
});

test('a reload during a step keeps the time since the step was opened', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	try {
		vi.setSystemTime(0);
		const first = await openOffline();
		first.opened('s1');

		vi.setSystemTime(600_000);
		const openRun = await openFresh();
		const s = openRun.step('s1')!;
		openRun.opened('s1');
		openRun.finish(s);

		expect(s.elapsed_seconds).toBe(600);
	} finally {
		vi.useRealTimers();
	}
});

test('an online reload keeps the opened time when the server copy wins', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	try {
		vi.setSystemTime(0);
		online();
		const first = await openFresh();
		first.opened('s1');

		vi.setSystemTime(600_000);
		const openRun = await openFresh();
		const s = openRun.step('s1')!;
		openRun.opened('s1');
		openRun.finish(s);

		expect(s.elapsed_seconds).toBe(600);
	} finally {
		vi.useRealTimers();
	}
});

test('a finished step reopened later counts its first time plus the new visit, across a reload', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	try {
		vi.setSystemTime(0);
		const first = await openOffline();
		first.opened('s1');
		vi.setSystemTime(600_000);
		first.finish(first.step('s1')!);

		vi.setSystemTime(4_200_000);
		first.addSet(first.step('s1')!);
		const openRun = await openFresh();
		openRun.opened('s1');
		vi.setSystemTime(4_500_000);
		openRun.finish(openRun.step('s1')!);

		expect(openRun.step('s1')!.elapsed_seconds).toBe(900);
	} finally {
		vi.useRealTimers();
	}
});

test('a finished step unlogged later counts on from its time', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	try {
		vi.setSystemTime(0);
		const openRun = await openOffline();
		const s = openRun.step('s1')!;
		openRun.opened('s1');
		openRun.setSets(s, [{ reps: 5, seconds: null, weight_kg: null }]);
		vi.setSystemTime(600_000);
		openRun.finish(s);
		vi.setSystemTime(4_200_000);
		openRun.unlog(s, []);
		vi.setSystemTime(4_500_000);
		openRun.finish(s);

		expect(s.elapsed_seconds).toBe(900);
	} finally {
		vi.useRealTimers();
	}
});

test('a step never finished keeps counting from when it was first opened', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	try {
		vi.setSystemTime(0);
		const openRun = await openOffline();
		openRun.opened('s1');
		vi.setSystemTime(4_200_000);
		openRun.addSet(openRun.step('s1')!);
		vi.setSystemTime(4_500_000);
		openRun.finish(openRun.step('s1')!);

		expect(openRun.step('s1')!.elapsed_seconds).toBe(4500);
	} finally {
		vi.useRealTimers();
	}
});

test('an unskipped step counts on from the time it had when skipped', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	try {
		vi.setSystemTime(0);
		const openRun = await openOffline();
		const s = openRun.step('s1')!;
		openRun.opened('s1');
		vi.setSystemTime(300_000);
		openRun.skip(s);
		vi.setSystemTime(4_000_000);
		openRun.unskip(s);
		vi.setSystemTime(4_100_000);
		openRun.finish(s);

		expect(s.elapsed_seconds).toBe(400);
	} finally {
		vi.useRealTimers();
	}
});

test('putClimb counts a graded climb with any send as sent, and an ungraded one never', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s1')!;
	s.kind = 'climbing';
	const climb = {
		step: 's1',
		position: 0,
		discipline: 'boulder' as const,
		setting: 'indoor' as const,
		board: null,
		angle: null,
		rope_style: null,
		grade: '6c',
		grade_system: 'font',
		goes: ['attempt' as const, 'send' as const, 'attempt' as const],
		seconds: null,
		stars: null,
		focus: null,
		notes: null
	};

	openRun.putClimb(s, 'c-1', climb);
	openRun.putClimb(s, 'c-2', { ...climb, goes: ['attempt'] });
	openRun.putClimb(s, 'c-3', { ...climb, grade: 'Traverse', grade_system: null, goes: ['send'] });

	expect(openRun.run!.climbs.map((c) => c.sent)).toStrictEqual([true, false, false]);
	expect(s.status).toBe('done');
});

test('removeClimb of the last climb reopens the step and queues the body before the delete', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s1')!;
	s.kind = 'climbing';
	const climb = {
		step: 's1',
		position: 0,
		discipline: 'boulder' as const,
		setting: 'indoor' as const,
		board: null,
		angle: null,
		rope_style: null,
		grade: '6c',
		grade_system: 'font',
		goes: ['send' as const],
		seconds: null,
		stars: null,
		focus: null,
		notes: null
	};
	openRun.putClimb(s, 'c-1', climb);
	openRun.putClimb(s, 'c-2', { ...climb, position: 1 });

	openRun.removeClimb(s, 'c-1');
	expect(s.status).toBe('done');

	openRun.removeClimb(s, 'c-2');
	expect(s.status).toBeNull();
	expect(openRun.run!.climbs).toStrictEqual([]);
	expect(urls(openRun.writes).slice(-2)).toStrictEqual([bodyUrl, `${bodyUrl}/climbs/c-2`]);
});

// Writes already queued on a phone sit under these keys, so they must not move.
test('a timer and a queued write keep their storage keys, and signing out clears both', async () => {
	const { writeTimers } = await import('./timerStore');
	const { clearRunStorage } = await import('./session');
	writeTimers('run-1', { rest: { endsAt: 1 } });
	localStorage.setItem('passion-pending:run-1', '{}');
	localStorage.setItem('passion-token', 't');
	expect(localStorage.getItem('passion-timer:run-1')).toBe('{"rest":{"endsAt":1},"v":1}');

	clearRunStorage();

	expect(Object.keys(localStorage)).toStrictEqual(['passion-token']);
});

const putPending = (id: string, over: Partial<Run>) =>
	localStorage.setItem(`passion-pending:${id}`, JSON.stringify({ run: { ...newRun(), id, ...over }, writes: [] }));

test('storedRuns lists the unfinished runs on the phone, newest first, and drops a broken copy', async () => {
	const { storedRuns } = await import('./runState.svelte');
	putPending('old', { started_at: '2026-10-01T08:00:00Z' });
	putPending('new', { started_at: '2026-10-03T08:00:00Z' });
	putPending('done', { started_at: '2026-10-02T08:00:00Z', finished_at: '2026-10-02T09:00:00Z' });
	localStorage.setItem('passion-pending:broken', '{nope');
	localStorage.setItem('passion-timer:old', '{}');

	expect(storedRuns().map((r) => r.id)).toStrictEqual(['new', 'old']);
	expect(localStorage.getItem('passion-pending:broken')).toBeNull();
	expect(localStorage.getItem('passion-timer:old')).toBe('{}');
});

test('storedRuns is empty when the phone holds nothing', async () => {
	const { storedRuns } = await import('./runState.svelte');
	expect(storedRuns()).toStrictEqual([]);
});

test('discardRun deletes nothing when the person says no', async () => {
	const { discardRun } = await import('./runState.svelte');
	online();
	sheet.answer = 'cancel';
	putPending('run-1', {});

	expect(await discardRun({ id: 'run-1', name: 'Strength' })).toBe(false);

	expect(fetch).not.toHaveBeenCalled();
	expect(localStorage.getItem('passion-pending:run-1')).not.toBeNull();
});

test('discardRun deletes the run on the server, then its copy and timers on the phone', async () => {
	const { discardRun } = await import('./runState.svelte');
	online();
	sheet.answer = 'ok';
	putPending('run-1', {});
	putPending('run-2', {});
	localStorage.setItem('passion-timer:run-1', '{}');
	localStorage.setItem('passion-timer:run-2', '{}');

	expect(await discardRun({ id: 'run-1', name: 'Strength' })).toBe(true);

	expect(sheet.ask).toHaveBeenCalledWith(expect.objectContaining({ title: 'Discard “Strength”?', danger: true }));
	expect(vi.mocked(fetch).mock.calls.map(([url, init]) => [url, init?.method])).toStrictEqual([[bodyUrl, 'DELETE']]);
	expect(Object.keys(localStorage).sort()).toStrictEqual(['passion-pending:run-2', 'passion-timer:run-2']);
});

// An entry written during the session outlives it, so one still waiting on
// the phone goes before the run does. The run's own writes do not.
test('discardRun sends a waiting journal entry before it deletes the run', async () => {
	const { discardRun } = await import('./runState.svelte');
	online();
	sheet.answer = 'ok';
	const entry = '/api/v1/journal/entry-1';
	localStorage.setItem(
		'passion-pending:run-1',
		JSON.stringify({
			run: { ...newRun(), id: 'run-1' },
			writes: [
				{ seq: 1, method: 'PUT', url: bodyUrl, body: {} },
				{ seq: 2, method: 'PUT', url: entry, body: { body: 'Hips in' } },
				{ seq: 3, method: 'PUT', url: `${entry}/pin` }
			]
		})
	);

	expect(await discardRun({ id: 'run-1', name: 'Strength' })).toBe(true);

	expect(vi.mocked(fetch).mock.calls.map(([url, init]) => [url, init?.method])).toStrictEqual([
		[entry, 'PUT'],
		[`${entry}/pin`, 'PUT'],
		[bodyUrl, 'DELETE']
	]);
});

test('writeJournal keeps one entry per session, on the run’s day, and queues only what changed', async () => {
	const openRun = await openOffline();

	openRun.writeJournal('Hips in', false);
	const url = `/api/v1/journal/${openRun.journal!.id}`;
	expect(urls(openRun.writes)).toStrictEqual([url]);
	openRun.writeJournal('Hips in', true);
	expect(urls(openRun.writes)).toStrictEqual([url, `${url}/pin`]);
	// A new text goes back in line, so the pin waiting on it follows.
	openRun.writeJournal('Hips in, then reach', true);
	expect(openRun.writes.map((w) => [w.method, w.url, w.body])).toStrictEqual([
		['PUT', url, { local_date: openRun.run!.local_date, body: 'Hips in, then reach', run: 'run-1' }],
		['PUT', `${url}/pin`, undefined]
	]);

	online();
	expect(await openRun.settle()).toBe(true);
	expect(vi.mocked(fetch).mock.calls.map(([u, init]) => [u, init?.method])).toStrictEqual([
		[url, 'PUT'],
		[`${url}/pin`, 'PUT']
	]);
	openRun.writeJournal('Hips in, then reach', true);
	expect(openRun.writes).toStrictEqual([]);
});

test('the entry written during a session comes back after a reload', async () => {
	const first = await openOffline();
	first.writeJournal('Hips in', true);
	const id = first.journal!.id;

	const openRun = await openFresh();
	expect(openRun.journal).toStrictEqual({ id, body: 'Hips in', pin: true });
	openRun.writeJournal('Hips in, then reach', true);
	expect(urls(openRun.writes)).toContain(`/api/v1/journal/${id}`);
});
// A refused entry cannot be saved by waiting, so it does not keep the run.
test('discardRun deletes the run when its waiting journal entry is refused', async () => {
	const { discardRun } = await import('./runState.svelte');
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) =>
			url.startsWith('/api/v1/journal/')
				? Response.json({ error: { code: 'invalid', message: 'body is required' } }, { status: 422 })
				: new Response(null, { status: 204 })
		)
	);
	sheet.answer = 'ok';
	localStorage.setItem(
		'passion-pending:run-1',
		JSON.stringify({ run: newRun(), writes: [{ seq: 1, method: 'PUT', url: '/api/v1/journal/entry-1', body: {} }] })
	);

	expect(await discardRun({ id: 'run-1', name: 'Strength' })).toBe(true);

	expect(vi.mocked(fetch).mock.calls.map(([url, init]) => [url, init?.method])).toStrictEqual([
		['/api/v1/journal/entry-1', 'PUT'],
		[bodyUrl, 'DELETE']
	]);
});

// Discarding a second session goes to Today, which opens the first one again.
// That one, and its copy on the phone, must stay.
test('discard keeps the session Today opens on the way', async () => {
	online();
	const openRun = await openFresh();
	const { goto } = await import('$app/navigation');
	vi.mocked(goto).mockImplementationOnce(async () => {
		// A write still in flight stores the discarded run again.
		putPending('run-1', {});
		openRun.use({ ...newRun(), id: 'run-0' });
	});
	sheet.answer = 'ok';
	putPending('run-0', {});

	await openRun.discard();

	expect(openRun.run?.id).toBe('run-0');
	expect(localStorage.getItem('passion-pending:run-0')).not.toBeNull();
	expect(localStorage.getItem('passion-pending:run-1')).toBeNull();
});

test('discard drops a copy of the run stored again on the way to Today', async () => {
	online();
	const openRun = await openFresh();
	const { goto } = await import('$app/navigation');
	vi.mocked(goto).mockImplementationOnce(async () => putPending('run-1', {}));
	sheet.answer = 'ok';

	await openRun.discard();

	expect(openRun.run).toBeNull();
	expect(localStorage.getItem('passion-pending:run-1')).toBeNull();
});

// Without a signal the run is still on the server, so the phone must keep its
// copy for a second try.
test('discardRun keeps the phone copy when the server cannot be reached', async () => {
	const { discardRun } = await import('./runState.svelte');
	offline();
	sheet.answer = 'ok';
	putPending('run-1', {});
	localStorage.setItem('passion-timer:run-1', '{}');

	await expect(discardRun({ id: 'run-1', name: 'Strength' })).rejects.toThrow();

	expect(Object.keys(localStorage).sort()).toStrictEqual(['passion-pending:run-1', 'passion-timer:run-1']);
});

test('discardRun keeps the run when its waiting journal entry cannot be sent', async () => {
	const { discardRun } = await import('./runState.svelte');
	offline();
	sheet.answer = 'ok';
	localStorage.setItem(
		'passion-pending:run-1',
		JSON.stringify({ run: newRun(), writes: [{ seq: 1, method: 'PUT', url: '/api/v1/journal/entry-1', body: {} }] })
	);

	await expect(discardRun({ id: 'run-1', name: 'Strength' })).rejects.toThrow();

	expect(vi.mocked(fetch).mock.calls.map(([, init]) => init?.method)).not.toContain('DELETE');
	expect(localStorage.getItem('passion-pending:run-1')).not.toBeNull();
});

// The finish page sends the journal and the length in a body write, then calls
// finish. A refused body write is dropped from the queue and settle still says
// every write went, so the caller must read refused, or the run finishes
// without what was typed.
test('settle says every write went when the server refused one, and refused says why', async () => {
	const openRun = await openOffline();
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => Response.json({ error: { code: 'invalid', message: 'elapsed_seconds is too large' } }, { status: 422 }))
	);
	openRun.run!.elapsed_seconds = 3.6e12;
	openRun.saveBody();

	expect(await openRun.settle()).toBe(true);
	expect(openRun.writes).toStrictEqual([]);
	expect(openRun.refused).toBe('elapsed_seconds is too large');
});

const setsUrl = (step: string) => `${bodyUrl}/steps/${step}/sets`;
const fail = (status: number, message = 'no') => Response.json({ error: { code: 'x', message } }, { status });
const sent = () => vi.mocked(fetch).mock.calls.map(([url, init]) => `${init?.method} ${url}`);

test('a stale body is answered 409, and the phone reads the run again and keeps what both devices logged', async () => {
	const openRun = await openOffline();
	const mine = openRun.step('s2')!;
	openRun.setSets(mine, [{ reps: 5, seconds: null, weight_kg: null }]);
	openRun.saveBody();

	const other = newRun();
	other.revision = 5;
	other.sections[1].items.push({ step: step('s9', row) });
	other.sets = [{ step: 's9', number: 1, exercise: row.id, reps: 8, seconds: null, weight_kg: null, rep_seconds: null }];
	let bodies = 0;
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit) => {
			if (init.method === 'GET') return Response.json(other);
			if (url === bodyUrl && bodies++ === 0) return fail(409);
			return url === bodyUrl ? Response.json({ ...other, revision: 6 }) : new Response(null, { status: 204 });
		})
	);

	expect(await openRun.settle()).toBe(true);

	const puts = vi.mocked(fetch).mock.calls.filter(([url, init]) => url === bodyUrl && init?.method === 'PUT');
	expect(puts).toHaveLength(2);
	const second = JSON.parse(puts[1][1]!.body as string);
	expect(second.revision).toBe(5);
	expect(JSON.stringify(second.sections)).toContain('s9');
	expect(openRun.run!.revision).toBe(6);
	expect(openRun.run!.sets.map((x) => x.step).sort()).toStrictEqual(['s2', 's9']);
	expect(sent()).toContain(`PUT ${setsUrl('s2')}`);
	expect(openRun.writes).toStrictEqual([]);
});

test('a body write carries the revision the phone holds', async () => {
	const openRun = await openOffline();
	vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ...newRun(), revision: 2 })));
	openRun.saveBody();
	await openRun.settle();
	expect(JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string).revision).toBe(1);
	expect(openRun.run!.revision).toBe(2);
});

test('refused writes wait in a list, and Retry sends them once the server takes them', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s2')!;
	openRun.setSets(s, [{ reps: 5, seconds: null, weight_kg: null }]);
	openRun.run!.elapsed_seconds = 99;
	openRun.saveBody();
	vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === bodyUrl ? fail(422, 'bad') : fail(404))));

	await openRun.settle();

	expect(openRun.writes).toStrictEqual([]);
	expect(urls(openRun.refusedWrites).sort()).toStrictEqual([bodyUrl, setsUrl('s2')]);
	expect(urls(stored().refusedWrites).sort()).toStrictEqual([bodyUrl, setsUrl('s2')]);
	expect(openRun.run!.sets).toHaveLength(1);

	vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })));
	openRun.retry();
	await openRun.settle();

	expect(openRun.refusedWrites).toStrictEqual([]);
	expect(sent()).toStrictEqual([`PUT ${bodyUrl}`, `PUT ${setsUrl('s2')}`]);
});

test('a set write refused with 404 is sent after the body once, and kept if that works', async () => {
	const openRun = await openOffline();
	openRun.setSets(openRun.step('s2')!, [{ reps: 5, seconds: null, weight_kg: null }]);
	let tries = 0;
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => (url === setsUrl('s2') && tries++ === 0 ? fail(404) : new Response(null, { status: 204 })))
	);

	await openRun.settle();

	expect(openRun.refusedWrites).toStrictEqual([]);
	expect(sent()).toStrictEqual([`PUT ${setsUrl('s2')}`, `PUT ${bodyUrl}`, `PUT ${setsUrl('s2')}`]);
});

test('Discard empties the refused list', async () => {
	const openRun = await openOffline();
	openRun.setSets(openRun.step('s2')!, [{ reps: 5, seconds: null, weight_kg: null }]);
	vi.stubGlobal('fetch', vi.fn(async () => fail(422)));
	await openRun.settle();
	expect(openRun.refusedWrites).toHaveLength(1);

	openRun.dropRefused();

	expect(openRun.refusedWrites).toStrictEqual([]);
	expect(stored().refusedWrites).toStrictEqual([]);
});

test('a full phone is reported, and the copy carries a version', async () => {
	const openRun = await openOffline();
	expect(stored().v).toBe(1);
	expect(openRun.storageFailed).toBe(false);
	localStorage.setItem = () => {
		throw new Error('quota');
	};

	openRun.saveBody();

	expect(openRun.storageFailed).toBe(true);
});

test('a copy of an unknown version is not used, and is left on the phone; one without a version is read', async () => {
	const { storedRun } = await import('./runState.svelte');
	localStorage.setItem('passion-pending:run-1', JSON.stringify({ v: 2, run: newRun(), writes: [] }));
	expect(storedRun('run-1')).toBeNull();
	expect(localStorage.getItem('passion-pending:run-1')).not.toBeNull();

	putPending('run-1', {});
	expect(storedRun('run-1')?.id).toBe('run-1');
});

test('a write queued while the run is read again survives', async () => {
	const openRun = await openOffline();
	let release!: () => void;
	vi.stubGlobal(
		'fetch',
		vi.fn(async (_url: string, init: RequestInit) => {
			if (init.method === 'GET') await new Promise<void>((r) => (release = r));
			return init.method === 'GET' ? Response.json(newRun()) : new Response(null, { status: 204 });
		})
	);
	(await import('./api')).forget();
	const loading = openRun.load('run-1');
	await vi.waitFor(() => expect(release).toBeTypeOf('function'));

	openRun.setSets(openRun.step('s1')!, [{ reps: 5, seconds: null, weight_kg: null }]);
	release();
	await loading;
	await openRun.settle();

	expect(openRun.run!.sets).toHaveLength(1);
	expect(sent()).toContain(`PUT ${setsUrl('s1')}`);
	expect(openRun.writes).toStrictEqual([]);
});

test('unsentWrites counts queued and refused writes on the phone', async () => {
	const { unsentWrites } = await import('./runState.svelte');
	localStorage.setItem(
		'passion-pending:other',
		JSON.stringify({ run: newRun(), writes: [{ seq: 1, method: 'PUT', url: 'a' }], refusedWrites: [{ seq: 2, method: 'PUT', url: 'b', message: 'x' }] })
	);
	expect(unsentWrites()).toBe(2);
});

// ---- QA: adversarial cases for revision, refused writes and the stored copy.
// A test named "QA GAP" fails today and is kept as evidence.

// A small server that checks the revision like PUT /runs/{id}: a body naming an
// old revision is 409, a body drops sets of steps it lacks, a sets write for a
// step it does not hold is 404.
function fakeServer(start: Run = newRun()) {
	const srv = { run: start, calls: [] as string[] };
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit) => {
			const method = init.method!;
			const body = init.body ? JSON.parse(init.body as string) : undefined;
			srv.calls.push(`${method} ${url}`);
			if (url === bodyUrl) {
				if (method === 'GET') return Response.json(srv.run);
				if (body.revision !== undefined && body.revision !== srv.run.revision) return fail(409);
				const held = new Set(stepsOf(body).map((s) => s.id));
				const { revision: _, ...fields } = body;
				srv.run = { ...srv.run, ...fields, revision: srv.run.revision + 1, sets: srv.run.sets.filter((s) => held.has(s.step)) };
				return Response.json(srv.run);
			}
			const m = /\/steps\/([^/]+)\/sets$/.exec(url);
			if (m && method === 'PUT') {
				const st = stepsOf(srv.run).find((s) => s.id === m[1]);
				if (!st) return fail(404);
				srv.run.sets = [
					...srv.run.sets.filter((s) => s.step !== st.id),
					...body.sets.map((x: object, i: number) => ({ ...x, step: st.id, number: i + 1, exercise: st.exercise }))
				];
			}
			return new Response(null, { status: 204 });
		})
	);
	return srv;
}

const ok = { reps: 5, seconds: null, weight_kg: null };
const lastStep = (r: Run) => stepsOf(r).at(-1)!;

test('QA two devices on one run each add a step and log a set: the server keeps both', async () => {
	const srv = fakeServer();
	const A = await openFresh();
	const B = await openFresh();

	A.addStep(dip);
	const mineA = lastStep(A.run!);
	await A.settle();
	B.addStep(row);
	const mineB = lastStep(B.run!);
	await B.settle();
	A.setSets(mineA, [ok]);
	B.setSets(B.step(mineB.id)!, [ok]);
	await A.settle();
	await B.settle();
	A.saveBody();
	await A.settle();

	const names = stepsOf(srv.run).map((s) => s.name);
	expect(names.filter((n) => n === 'Dip' || n === 'Row').sort()).toStrictEqual(['Dip', 'Dip', 'Row']);
	expect(srv.run.sets.map((s) => s.exercise).sort()).toStrictEqual([dip.id, row.id].sort());
});

test('409 merge: the server has a step the phone lacks and the phone queued sets on a step the server lacks', async () => {
	const openRun = await openOffline();
	openRun.addStep(row);
	const mine = lastStep(openRun.run!);
	openRun.setSets(mine, [ok]);
	const other = newRun();
	other.revision = 5;
	other.sections[1].items.push({ step: step('s9', pullUp) });
	other.sets = [{ step: 's9', number: 1, exercise: pullUp.id, reps: 8, seconds: null, weight_kg: null, rep_seconds: null }];
	const srv = fakeServer(other);

	expect(await openRun.settle()).toBe(true);

	expect(stepsOf(srv.run).map((s) => s.id)).toEqual(expect.arrayContaining(['s9', mine.id]));
	expect(srv.run.sets.map((s) => s.step).sort()).toStrictEqual(['s9', mine.id].sort());
	expect(openRun.writes).toStrictEqual([]);
	expect(openRun.refusedWrites).toStrictEqual([]);
});

test('an old stored copy with no revision sends the body with none, and adopts the one it gets back', async () => {
	const run = newRun();
	delete (run as Partial<Run>).revision;
	localStorage.setItem(
		'passion-pending:run-1',
		JSON.stringify({ run, writes: [{ seq: 1, method: 'PUT', url: bodyUrl, body: toRunBody(run) }] })
	);
	const srv = fakeServer();
	const { openRun } = await (async () => {
		vi.resetModules();
		return import('./runState.svelte');
	})();
	await openRun.load('run-1');
	await openRun.settle();

	const put = vi.mocked(fetch).mock.calls.find(([, i]) => i?.method === 'PUT')!;
	expect('revision' in JSON.parse(put[1]!.body as string)).toBe(false);
	expect(openRun.run!.revision).toBe(srv.run.revision);
});

test('the server answering 409 every time stalls the queue and keeps the write', async () => {
	const openRun = await openOffline();
	openRun.saveBody();
	vi.stubGlobal('fetch', vi.fn(async (_u: string, i: RequestInit) => (i.method === 'GET' ? Response.json(newRun()) : fail(409))));

	expect(await openRun.settle()).toBe(false);

	expect(openRun.stalled).toBe(true);
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl]);
	expect(openRun.refusedWrites).toStrictEqual([]);
});

test('Retry that is refused again keeps every write in the refused list', async () => {
	const openRun = await openOffline();
	openRun.setSets(openRun.step('s2')!, [ok]);
	openRun.run!.elapsed_seconds = 99;
	openRun.saveBody();
	vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === bodyUrl ? fail(422, 'bad') : fail(404))));
	await openRun.settle();

	openRun.retry();
	await openRun.settle();

	expect(urls(openRun.refusedWrites).sort()).toStrictEqual([bodyUrl, setsUrl('s2')]);
	expect(openRun.writes).toStrictEqual([]);
});

test('QA GAP (wrong state): a refused write stays in the list after the same change is sent again and accepted', async () => {
	const openRun = await openOffline();
	// Imported after openOffline, which resets modules: this is its module.
	const { unsentWrites } = await import('./runState.svelte');
	const s = openRun.step('s2')!;
	openRun.setSets(s, [ok]);
	vi.stubGlobal('fetch', vi.fn(async () => fail(422)));
	await openRun.settle();
	expect(openRun.refusedWrites).toHaveLength(1);

	vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })));
	openRun.setSets(s, [{ ...ok, reps: 6 }]);
	await openRun.settle();

	expect(openRun.refusedWrites).toStrictEqual([]);
	expect(unsentWrites()).toBe(0);
});

test('QA GAP (wrong state): Discard leaves the phone showing a set the server refused', async () => {
	const openRun = await openOffline();
	openRun.setSets(openRun.step('s2')!, [ok]);
	vi.stubGlobal('fetch', vi.fn(async () => fail(422)));
	await openRun.settle();

	openRun.dropRefused();

	expect(openRun.run!.sets.filter((x) => x.step === 's2')).toStrictEqual([]);
});

test('QA GAP (loses data): a copy of a newer version is deleted by a plain read', async () => {
	const { storedRuns, unsentWrites } = await import('./runState.svelte');
	localStorage.setItem(
		'passion-pending:run-1',
		JSON.stringify({ v: 2, run: newRun(), writes: [{ seq: 1, method: 'PUT', url: setsUrl('s1'), body: { sets: [ok] } }] })
	);

	storedRuns();
	unsentWrites();

	expect(localStorage.getItem('passion-pending:run-1')).not.toBeNull();
});

test('QA GAP (loses data): an unreadable copy with unsent writes is not counted, so Log out does not warn', async () => {
	const { unsentWrites } = await import('./runState.svelte');
	localStorage.setItem(
		'passion-pending:run-1',
		JSON.stringify({ v: 2, run: newRun(), writes: [{ seq: 1, method: 'PUT', url: setsUrl('s1'), body: { sets: [ok] } }] })
	);

	expect(unsentWrites()).toBeGreaterThan(0);
});

test('a first write on a phone that cannot store reports it and still reaches the server', async () => {
	const srv = fakeServer();
	localStorage.setItem = () => {
		throw new Error('quota');
	};
	const openRun = await openFresh();
	expect(openRun.storageFailed).toBe(true);

	openRun.setSets(openRun.step('s2')!, [ok]);
	await openRun.settle();

	expect(openRun.storageFailed).toBe(true);
	expect(srv.run.sets.map((s) => s.step)).toStrictEqual(['s2']);
});

test('QA GAP (loses data): after storage fails, the old copy replays a set the person has since changed', async () => {
	const openRun = await openOffline();
	const s = openRun.step('s2')!;
	openRun.setSets(s, [{ ...ok, reps: 5 }]);
	const real = localStorage.setItem.bind(localStorage);
	localStorage.setItem = () => {
		throw new Error('quota');
	};
	openRun.setSets(s, [{ ...ok, reps: 8 }]);
	const srv = fakeServer();
	await openRun.settle();
	expect(srv.run.sets[0].reps).toBe(8);
	localStorage.setItem = real;

	const reopened = await openFresh();
	await reopened.settle();

	expect(srv.run.sets.map((x) => x.reps)).toStrictEqual([8]);
});

test('QA GAP (loses data): two tabs offline keep one queue, so a reload drops the other tab’s sets', async () => {
	online();
	const A = await openFresh();
	const B = await openFresh();
	offline();

	A.setSets(A.step('s1')!, [ok]);
	B.setSets(B.step('s2')!, [ok]);

	const reopened = await openFresh();
	expect(urls(reopened.writes).sort()).toStrictEqual([setsUrl('s1'), setsUrl('s2')]);
});

test('setBodyweight saves the weight in the run body, on the phone first', async () => {
	const openRun = await openOffline();
	openRun.setBodyweight(71.5);

	expect(openRun.run!.bodyweight_kg).toBe(71.5);
	expect(urls(openRun.writes)).toStrictEqual([bodyUrl]);
	expect(openRun.writes[0].body).toMatchObject({ bodyweight_kg: 71.5 });
	expect(urls(stored().writes)).toStrictEqual([bodyUrl]);

	openRun.setBodyweight(null);
	expect(openRun.writes.at(-1)!.body).toMatchObject({ bodyweight_kg: null });
});

test('finishing with refused writes asks first, and drops them only on yes', async () => {
	const openRun = await openOffline();
	openRun.setSets(openRun.step('s2')!, [ok]);
	vi.stubGlobal('fetch', vi.fn(async () => fail(422)));
	await openRun.settle();
	expect(openRun.refusedWrites).toHaveLength(1);

	sheet.answer = 'cancel';
	expect(await openRun.confirmFinish()).toBe(false);
	expect(openRun.refusedWrites).toHaveLength(1);

	sheet.answer = 'alt';
	expect(await openRun.confirmFinish()).toBe(true);
	expect(sheet.ask.mock.calls.at(-1)![0].title).toContain('1 change did not save');
	expect(openRun.refusedWrites).toStrictEqual([]);
});

test('finishing with refused writes and Retry sends them again and does not finish', async () => {
	const openRun = await openOffline();
	openRun.setSets(openRun.step('s2')!, [ok]);
	vi.stubGlobal('fetch', vi.fn(async () => fail(422)));
	await openRun.settle();

	sheet.answer = 'ok';
	expect(await openRun.confirmFinish()).toBe(false);
	expect(openRun.refusedWrites).toStrictEqual([]);
});

test('finishing with nothing refused does not ask', async () => {
	const openRun = await openOffline();
	sheet.answer = 'cancel';
	sheet.ask.mockClear();
	expect(await openRun.confirmFinish()).toBe(true);
	expect(sheet.ask).not.toHaveBeenCalled();
});

// Start with no signal: the phone makes the run and sends it with PUT.

const tpl = {
	id: 'tpl-1',
	shipped: false,
	private: false,
	name: 'Power',
	notes: null,
	source: null,
	color: null,
	icon: null,
	needs: null,
	tags: [],
	retired_at: null,
	sections: [
		{ name: 'Main', notes: null, items: [{ step: toStep(pullUp) }, { choice: { name: 'Pull', notes: null, pick: 1, options: [toStep(dip), toStep(row)] } }] }
	]
};

// A server that makes a run on its first PUT of an unknown id and counts them.
function creatingServer(opts: { loseFirstAnswer?: boolean } = {}) {
	const srv = { runs: new Map<string, Record<string, unknown>>(), puts: 0 };
	let lost = opts.loseFirstAnswer ?? false;
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit) => {
			const m = /^\/api\/v1\/runs\/([^/]+)$/.exec(url);
			if (!m || init.method !== 'PUT') return new Response(null, { status: 204 });
			const body = JSON.parse(init.body as string);
			srv.puts++;
			const had = srv.runs.get(m[1]);
			if (!had && body.revision !== 0) return fail(404);
			srv.runs.set(m[1], { ...(had ?? { revision: 0 }), ...body, revision: had ? (had.revision as number) + 1 : 0 });
			if (lost) {
				lost = false;
				throw new TypeError('answer lost');
			}
			return Response.json(srv.runs.get(m[1]));
		})
	);
	return srv;
}

async function startOffline(body: Parameters<typeof import('./runState.svelte').startRun>[0]) {
	vi.resetModules();
	const { rememberTemplates } = await import('./template');
	rememberTemplates([tpl]);
	offline();
	const { openRun, startRun } = await import('./runState.svelte');
	return { openRun, run: await startRun(body) };
}

test('Start with no signal opens a run made on the phone and queues its PUT', async () => {
	const { openRun, run } = await startOffline({ template: 'tpl-1' });

	expect(openRun.run).toBe(run);
	expect(run).toMatchObject({ name: 'Power', template: 'tpl-1', revision: 0, finished_at: null });
	expect(run.plan).toStrictEqual(tpl.sections);
	const ids = [...stepsOf(run).map((s) => s.id), ...run.sections[0].items.flatMap((i) => i.choice?.id ?? [])];
	expect(ids).toHaveLength(2);
	expect(new Set(ids).size).toBe(2);
	expect(urls(openRun.writes)).toStrictEqual([`/api/v1/runs/${run.id}`]);
	expect(openRun.writes[0].body).toMatchObject({ template: 'tpl-1', name: 'Power' });
	expect(JSON.parse(localStorage.getItem(`passion-pending:${run.id}`)!).writes).toHaveLength(1);
});

test('Start with no signal, then reconnect: one run on the server', async () => {
	const { openRun, run } = await startOffline({ template: 'tpl-1' });
	// A change before the signal returns replaces the queued body, and still names the template.
	openRun.setBodyweight(70);
	expect(openRun.writes[0].body).toMatchObject({ template: 'tpl-1', bodyweight_kg: 70 });

	const srv = creatingServer();
	await openRun.settle();
	await openRun.flush();

	expect(srv.runs.size).toBe(1);
	expect(srv.runs.get(run.id)).toMatchObject({ template: 'tpl-1', bodyweight_kg: 70 });
	expect(openRun.writes).toStrictEqual([]);
});

test('a lost answer to the first PUT retries into the same run', async () => {
	const { openRun, run } = await startOffline({ template: 'tpl-1' });
	const srv = creatingServer({ loseFirstAnswer: true });

	await openRun.flush();
	expect(openRun.stalled).toBe(true);
	await openRun.flush();

	expect(srv.puts).toBe(2);
	expect(srv.runs.size).toBe(1);
	expect([...srv.runs.keys()]).toStrictEqual([run.id]);
	expect(openRun.writes).toStrictEqual([]);
});

test('a blank session starts with no signal, with no template to send', async () => {
	const { openRun, run } = await startOffline({ name: 'Open session' });

	expect(run).toMatchObject({ name: 'Open session', plan: null, template: null, sections: [] });
	expect(openRun.writes[0].body).not.toHaveProperty('template', 'tpl-1');
});

test('a scheduled session starts from the template on the phone, and sends only the scheduled id', async () => {
	const { openRun, run } = await startOffline({ scheduled: 'day-1', template: 'tpl-1' });

	expect(run).toMatchObject({ scheduled: 'day-1', template: 'tpl-1', name: 'Power' });
	expect(openRun.writes[0].body).toMatchObject({ scheduled: 'day-1' });
	expect(openRun.writes[0].body).not.toHaveProperty('template');
});

test('a template the phone does not hold cannot start with no signal', async () => {
	vi.resetModules();
	offline();
	const { startRun } = await import('./runState.svelte');
	await expect(startRun({ template: 'nope' })).rejects.toThrow();
});
