import { askSheet, confirmSheet } from './confirm.svelte';
import { goto } from '$app/navigation';
import { RequestFailed, request, unreachable } from './api';
import { newId } from './id';
import {
	cleanSet,
	isFinished,
	setsOf,
	stepsOf,
	toRunBody,
	untouchedSteps,
	type Climb,
	type ClimbFields,
	type Run,
	type RunChoice,
	type RunSection,
	type RunStep,
	type SetFields
} from './run';
import { sideCount, type Exercise } from './exercise';
import { localToday } from './plan';
import { pendingPrefix, timerPrefix } from './session';
import { templateOn, toStep, type Section, type Step } from './template';
import { reading, rows, timedRows, timeline } from './timeline';
import { readTimers } from './timerStore';

// A write waiting for the server. A newer write to the same url replaces an
// older one, since each carries the whole list or the whole run.
type Write = { seq: number; method: 'PUT' | 'DELETE'; url: string; body?: unknown };

export type RefusedWrite = Write & { message: string };

const storedVersion = 1;

// opened holds when each step was first reached, so a reload keeps its time.
type Stored = {
	v?: number;
	run: Run;
	writes: Write[];
	refusedWrites?: RefusedWrite[];
	opened?: Record<string, number>;
	drafts?: Record<string, ClimbDraft>;
	journal?: RunJournal;
};

// The journal entry written during a run. The sheet opens on it again, so
// one session writes one entry.
export type RunJournal = { id: string; body: string; pin: boolean };

// The climb on a step's card before its first go.
export type ClimbDraft = { id: string; grade: string | null; seconds: number | null; focus: string | null; notes: string | null };

const storageKey = (id: string) => `${pendingPrefix}${id}`;

function readStored(id: string): Stored | null {
	try {
		const raw = localStorage.getItem(storageKey(id));
		if (!raw) return null;
		const stored = JSON.parse(raw) as Stored;
		// A copy from before versions had this shape. One from another version
		// is left alone, since a newer build may still want it.
		if (stored.v !== undefined && stored.v !== storedVersion) return null;
		return stored;
	} catch {
		localStorage.removeItem(storageKey(id));
		return null;
	}
}

// storedRuns are the unfinished runs this phone holds a copy of, newest first.
export function storedRuns(): Run[] {
	return Object.keys(localStorage)
		.filter((k) => k.startsWith(pendingPrefix))
		.flatMap((k) => readStored(k.slice(pendingPrefix.length))?.run ?? [])
		.filter((r) => r.finished_at === null)
		.sort((a, b) => b.started_at.localeCompare(a.started_at));
}

// discardRun deletes a run once the person confirms, with this phone's copy of
// it. It leaves the open run alone, so Today can discard a stale run. A
// journal entry written during the run outlives it, so one still on the phone
// is sent first.
export async function discardRun(run: { id: string; name: string }): Promise<boolean> {
	if (!(await confirmSheet({ title: `Discard “${run.name}”?`, text: 'Everything logged in it is deleted. Entries you wrote in the Journal stay.', ok: 'Discard', danger: true }))) return false;
	for (const w of readStored(run.id)?.writes.filter((w) => w.url.startsWith('/api/v1/journal/')) ?? []) {
		try {
			await request(w.method, w.url, w.body);
		} catch (e) {
			if (unreachable(e)) throw e;
		}
	}
	try {
		await request('DELETE', `/api/v1/runs/${run.id}`);
	} catch (e) {
		// A run made with no signal may never have reached the server.
		if (!(e instanceof RequestFailed && e.status === 404)) throw e;
	}
	localStorage.removeItem(storageKey(run.id));
	localStorage.removeItem(`${timerPrefix}${run.id}`);
	return true;
}

// unsentWrites counts the changes that have not reached the server: those
// still queued and those it refused. The open run is read from memory, which
// is ahead of the phone's copy when storage failed.
export function unsentWrites(): number {
	const open = openRun.run?.id;
	const kept = Object.keys(localStorage)
		.filter((k) => k.startsWith(pendingPrefix))
		.map((k) => {
			let stored: Stored | null = null;
			try {
				stored = JSON.parse(localStorage.getItem(k) ?? 'null');
			} catch {
			}
			return { id: k.slice(pendingPrefix.length), n: (stored?.writes?.length ?? 0) + (stored?.refusedWrites?.length ?? 0) };
		});
	const here = openRun.run ? openRun.writes.length + openRun.refusedWrites.length : 0;
	return kept.reduce((n, k) => n + (k.id === open ? Math.max(k.n, here) : k.n), open && !kept.some((k) => k.id === open) ? here : 0);
}

// storedRun is this phone's copy of a run, if it holds one.
export function storedRun(id: string): Run | null {
	return readStored(id)?.run ?? null;
}

// The run the person has open. The session screen and the player share it.
// Every change lands here first and reaches the server through the queue, so
// a gym with no signal loses nothing.
class OpenRun {
	run = $state<Run | null>(null);
	writes = $state<Write[]>([]);
	refused = $state('');
	refusedWrites = $state<RefusedWrite[]>([]);
	storageFailed = $state(false);
	// True while writes wait after a send that did not reach the server.
	stalled = $state(false);
	// The step the person last had open on this phone.
	here = $state<string | null>(null);
	journal = $state<RunJournal | null>(null);
	#seq = 0;
	#flushing = false;
	#resent = new Set<number>();
	// Every url this tab has queued or read from the phone's copy. A write in
	// the copy with another url came from a second tab on the same run.
	#known = new Set<string>();
	#openedAt = new Map<string, number>();
	#drafts = new Map<string, ClimbDraft>();

	async load(id: string) {
		const stored = readStored(id);
		if (this.run?.id !== id) {
			this.refused = '';
			this.stalled = false;
			this.storageFailed = false;
			this.#known.clear();
			this.refusedWrites = stored?.refusedWrites ?? [];
			this.journal = stored?.journal ?? null;
		}
		for (const [step, at] of Object.entries(stored?.opened ?? {})) {
			if (!this.#openedAt.has(step)) this.#openedAt.set(step, at);
		}
		for (const [step, d] of Object.entries(stored?.drafts ?? {})) {
			if (!this.#drafts.has(step)) this.#drafts.set(step, d);
		}
		const useStored = () => {
			this.run = stored!.run;
			this.writes = stored!.writes;
			this.#seq = Math.max(0, ...stored!.writes.map((w) => w.seq));
			for (const w of stored!.writes) this.#known.add(w.url);
			void this.flush();
		};
		// Unsent writes make the phone's copy newer than the server's, and so
		// does a refused one, which the server does not have.
		if (stored?.writes.length || stored?.refusedWrites?.length) return useStored();
		const queued = this.#seq;
		try {
			const fetched = await request<Run>('GET', `/api/v1/runs/${id}`);
			// A change made while the GET was out is not in it. The local run
			// keeps it, and the server's revision check catches up the rest.
			if (this.#seq !== queued && this.run?.id === id) return void this.flush();
			this.run = fetched;
			this.writes = [];
			this.#store();
		} catch (e) {
			// With no signal, the copy on the phone still runs the session.
			if (!unreachable(e) || !stored) throw e;
			useStored();
		}
	}

	// discard deletes the run once the person confirms. It leaves for Today
	// before it drops the run, because the open page reads it. Today can open
	// another running session on the way, which must stay open.
	async discard() {
		const run = this.run!;
		if (!(await discardRun(run))) return;
		await goto('/');
		this.forget(run);
	}

	// forget drops a deleted run with its unsent writes and its clocks. It
	// closes the run only if it is still the one open.
	forget(run = this.run) {
		if (!run) return;
		localStorage.removeItem(storageKey(run.id));
		localStorage.removeItem(`${timerPrefix}${run.id}`);
		if (this.run?.id === run.id) this.use(null);
	}

	// use opens a run with nothing queued, refused or stalled.
	use(run: Run | null) {
		this.run = run;
		this.writes = [];
		this.#known.clear();
		this.refused = '';
		this.refusedWrites = [];
		this.storageFailed = false;
		this.stalled = false;
		this.here = null;
		this.journal = null;
	}

	// writeJournal saves the session's entry through the queue, so it waits
	// out a lost signal like the rest of the run. The entry takes the run's
	// day, which a session past midnight keeps. The pin follows the entry,
	// since a pin on an entry the server lacks is refused: a pin still waiting
	// goes back in line behind a new text. Only what changed is sent, so a pin
	// set in the Journal is not undone from here.
	writeJournal(body: string, pin: boolean) {
		const run = this.run!;
		const was = this.journal;
		const id = was?.id ?? newId();
		this.journal = { id, body, pin };
		const url = `/api/v1/journal/${id}`;
		if (body !== was?.body) this.#queue('PUT', url, { local_date: run.local_date, body, run: run.id });
		if (pin !== (was?.pin ?? false) || this.writes.some((w) => w.url === `${url}/pin`)) {
			this.#queue(pin ? 'PUT' : 'DELETE', `${url}/pin`);
		}
	}

	// reopen makes a step not done, with no time.
	#reopen(step: RunStep) {
		step.status = null;
		this.#resume(step);
	}

	// resume restarts a finished step's clock from the time it already had, so a
	// return to add a set does not count the time away.
	#resume(step: RunStep) {
		if (step.elapsed_seconds !== null) this.#openedAt.set(step.id, Date.now() - step.elapsed_seconds * 1000);
		step.elapsed_seconds = null;
	}

	// dropSetWrites drops a set write still waiting for a step, which the
	// server would refuse once the step is gone or skipped.
	#dropSetWrites(step: string) {
		this.writes = this.writes.filter((w) => w.url !== `/api/v1/runs/${this.run!.id}/steps/${step}/sets`);
	}

	// choice finds where a choice sits in the run.
	#choice(id: string) {
		for (const section of this.run!.sections) {
			const i = section.items.findIndex((item) => item.choice?.id === id);
			if (i >= 0) return { section, i, choice: section.items[i].choice! };
		}
	}

	step(id: string): RunStep | undefined {
		return this.run ? stepsOf(this.run).find((s) => s.id === id) : undefined;
	}

	// setSets replaces a step's sets. The server marks the step done at its
	// first set, and this mirrors that, so the next body write agrees.
	setSets(step: RunStep, typed: SetFields[]) {
		const run = this.run!;
		const sets = typed.map(cleanSet);
		run.sets = [
			...run.sets.filter((s) => s.step !== step.id),
			...sets.map((s, i) => ({ ...s, step: step.id, number: i + 1, exercise: step.exercise }))
		];
		if (sets.length && step.status === null) step.status = 'done';
		this.#queue('PUT', `/api/v1/runs/${run.id}/steps/${step.id}/sets`, { sets });
	}

	// unlog keeps only the first sets as done and reopens the step. A step
	// left with no sets is not done any more.
	unlog(step: RunStep, keep: SetFields[]) {
		if (!keep.length) step.status = null;
		this.#resume(step);
		this.saveBody();
		this.setSets(step, keep);
	}

	// saveBody sends the whole run after a change to its sections or fields.
	saveBody() {
		const run = this.run!;
		const body = toRunBody($state.snapshot(run) as Run);
		// Until the server has the run, each body can be the one that makes it.
		const made = run.revision === 0 ? (run.scheduled ? { scheduled: run.scheduled } : { template: run.template }) : {};
		this.#queue('PUT', `/api/v1/runs/${run.id}`, { ...body, ...made });
	}

	setBodyweight(kg: number | null) {
		this.run!.bodyweight_kg = kg;
		this.saveBody();
	}

	// opened notes when the person first reached a step on this phone, which is
	// where the time written when they move on starts.
	opened(step: string) {
		this.here = step;
		if (this.#openedAt.has(step)) return;
		this.#openedAt.set(step, Date.now());
		this.#store();
	}

	draft(step: string): ClimbDraft | null {
		return this.#drafts.get(step) ?? null;
	}

	setDraft(step: string, draft: ClimbDraft | null) {
		if (draft) this.#drafts.set(step, draft);
		else this.#drafts.delete(step);
		this.#store();
	}

	#elapsed(step: string) {
		const at = this.#openedAt.get(step);
		return at === undefined ? 0 : Math.round((Date.now() - at) / 1000);
	}

	// finish marks that the person moved on from a step, keeping what it logged.
	finish(step: RunStep) {
		step.elapsed_seconds = this.#elapsed(step.id);
		this.saveBody();
	}

	// putClimb writes a climb under an id this phone picks, so a retry
	// writes the same climb. The server marks the step done at its first climb.
	putClimb(step: RunStep, id: string, fields: ClimbFields) {
		const run = this.run!;
		const sent = fields.grade_system !== null && fields.goes.includes('send');
		const climb: Climb = { ...fields, id, exercise: step.exercise, sent };
		const i = run.climbs.findIndex((c) => c.id === id);
		if (i >= 0) run.climbs[i] = climb;
		else run.climbs.push(climb);
		if (step.status === null) step.status = 'done';
		this.#queue('PUT', `/api/v1/runs/${run.id}/climbs/${id}`, fields);
	}

	// removeClimb replaces an unsent write of the climb, if any. The server
	// then answers 404, which counts as done. A step left with no climbs is
	// open and not done again, as removeSet leaves it.
	removeClimb(step: RunStep, id: string) {
		const run = this.run!;
		run.climbs = run.climbs.filter((c) => c.id !== id);
		if (!run.climbs.some((c) => c.step === step.id)) {
			this.#reopen(step);
			this.saveBody();
		}
		this.#queue('DELETE', `/api/v1/runs/${run.id}/climbs/${id}`);
	}

	// pick puts the chosen options in the choice's place, as new steps that
	// remember the choice they came from.
	pick(choiceId: string, options: Step[]) {
		const at = this.#choice(choiceId);
		if (!at) return;
		const choice = $state.snapshot(at.choice) as RunChoice;
		const steps = options.map((o) => ({
			step: {
				...($state.snapshot(o) as Step),
				id: newId(),
				status: null,
				run_notes: null,
				elapsed_seconds: null,
				from_choice: choice
			}
		}));
		at.section.items.splice(at.i, 1, ...steps);
		this.saveBody();
	}

	// addStep puts a library exercise at the end of a section, the last one
	// unless told. An open run starts with no sections, so the first exercise
	// makes one.
	addStep(e: Exercise, section?: number) {
		const run = this.run!;
		if (!run.sections.length) run.sections.push({ name: 'Exercises', notes: null, items: [] });
		const step: RunStep = { ...toStep(e), id: newId(), status: null, run_notes: null, elapsed_seconds: null };
		run.sections[section ?? run.sections.length - 1].items.push({ step });
		this.saveBody();
	}

	addSection(name: string) {
		this.run!.sections.push({ name, notes: null, items: [] });
		this.saveBody();
	}

	// removeStep drops a step nothing was logged against, and any set write
	// still waiting for it, which the server would refuse.
	removeStep(id: string) {
		const run = this.run!;
		for (const section of run.sections) section.items = section.items.filter((it) => it.step?.id !== id);
		this.#dropSetWrites(id);
		this.saveBody();
	}

	// moveStep puts a step at `index` in `section`, counted after it is taken
	// out of its place.
	moveStep(id: string, section: number, index: number) {
		const run = this.run!;
		const from = run.sections.find((s) => s.items.some((it) => it.step?.id === id))!;
		const at = from.items.findIndex((it) => it.step?.id === id);
		const [item] = from.items.splice(at, 1);
		run.sections[section].items.splice(index, 0, item);
		this.saveBody();
	}

	// dropStep puts a step before item `before` of `section`, counted while
	// the step is still in its place, as a drag shows it.
	dropStep(id: string, section: number, before: number) {
		const from = this.run!.sections.findIndex((s) => s.items.some((it) => it.step?.id === id));
		const at = this.run!.sections[from].items.findIndex((it) => it.step?.id === id);
		const index = from === section && at < before ? before - 1 : before;
		if (from === section && index === at) return;
		this.moveStep(id, section, index);
	}

	// shiftStep moves a step one place up or down. Past the edge of its
	// section it goes to the end of the section before, or the start of the
	// one after.
	shiftStep(id: string, by: -1 | 1) {
		const sections = this.run!.sections;
		const s = sections.findIndex((x) => x.items.some((it) => it.step?.id === id));
		const at = sections[s].items.findIndex((it) => it.step?.id === id);
		const inside = at + by >= 0 && at + by < sections[s].items.length;
		if (inside) this.moveStep(id, s, at + by);
		else if (by < 0) this.moveStep(id, s - 1, sections[s - 1].items.length);
		else this.moveStep(id, s + 1, 0);
	}

	// logTimer logs the blocks a running timer finished, including those after
	// the person left its step.
	logTimer() {
		const run = this.run!;
		const t = readTimers(run.id).timed;
		const step = t ? this.step(t.step) : undefined;
		if (!t || !step || isFinished(step)) return;
		const phases = timeline(step, t.extra);
		const done = rows(phases, reading(phases, t.clock, Date.now(), t.leftAt), t.short);
		const logged = setsOf(run, step.id);
		if (done.length <= logged.length) return;
		this.setSets(step, timedRows(step, phases, done, logged, t.weight, t.right));
	}

	// unskip brings a skipped step back, with nothing logged.
	unskip(step: RunStep) {
		this.#reopen(step);
		this.saveBody();
	}

	// addSet plans one more set, which reopens a finished step. The set page
	// shows one row for a step planned with none, so it passes its own count.
	addSet(step: RunStep, count = step.sets ?? 0) {
		step.sets = count + 1;
		this.#resume(step);
		this.saveBody();
	}

	// removeSet drops one of a step's sets, and what it logged if it was done.
	removeSet(step: RunStep, i: number, count: number) {
		const sides = sideCount(step);
		const logged = setsOf(this.run!, step.id);
		const keep = logged.filter((_, k) => Math.floor(k / sides) !== i);
		step.sets = Math.max(0, count - 1);
		if (!keep.length) this.#reopen(step);
		this.saveBody();
		if (keep.length !== logged.length) this.setSets(step, keep);
	}

	// skip drops what the step logged, as the server does, and any set write
	// still waiting, which the server would refuse.
	skip(step: RunStep) {
		this.#skipStep(step);
		this.saveBody();
	}

	#skipStep(step: RunStep) {
		step.status = 'skipped';
		step.elapsed_seconds = this.#elapsed(step.id);
		this.run!.sets = this.run!.sets.filter((s) => s.step !== step.id);
		this.#dropSetWrites(step.id);
	}

	// skipSection skips the steps of section `at` that nothing was logged on,
	// and the choices not picked from, in one save.
	skipSection(at: number) {
		const section = this.run!.sections[at];
		for (const step of untouchedSteps(this.run!, section)) this.#skipStep(step);
		for (const it of section.items) if (it.choice) it.choice.skipped = true;
		this.saveBody();
	}

	// unskipSection brings back what skipSection or a Skip passed by.
	unskipSection(at: number) {
		for (const it of this.run!.sections[at].items) {
			if (it.step?.status === 'skipped') this.#reopen(it.step);
			if (it.choice) it.choice.skipped = false;
		}
		this.saveBody();
	}

	// skipChoice passes a choice by without a pick, and unskipChoice offers it
	// again.
	skipChoice(choice: RunChoice) {
		choice.skipped = true;
		this.saveBody();
	}

	unskipChoice(choice: RunChoice) {
		choice.skipped = false;
		this.saveBody();
	}

	// The body goes as it is now, since the copy that was refused is out of date.
	retry() {
		const list = this.refusedWrites;
		this.refusedWrites = [];
		this.refused = '';
		this.#resent.clear();
		const bodyUrl = `/api/v1/runs/${this.run!.id}`;
		for (const { url, method, body } of list) {
			if (url === bodyUrl) this.saveBody();
			else if (!this.writes.some((w) => w.url === url)) this.#queue(method, url, body);
		}
		this.#store();
		void this.flush();
	}

	async confirmFinish(): Promise<boolean> {
		const n = this.refusedWrites.length;
		if (!n) return true;
		const what = n === 1 ? '1 change did not save' : `${n} changes did not save`;
		const a = await askSheet({ title: `${what}`, text: 'Retry sends them again. Discard and finish drops them.', ok: 'Retry', alt: 'Discard and finish' });
		if (a === 'ok') this.retry();
		if (a !== 'alt') return false;
		this.dropRefused();
		return true;
	}

	dropRefused() {
		const run = this.run;
		for (const { url } of this.refusedWrites) {
			const step = /\/steps\/([^/]+)\/sets$/.exec(url)?.[1];
			const climb = /\/climbs\/([^/]+)$/.exec(url)?.[1];
			if (run && step) run.sets = run.sets.filter((x) => x.step !== step);
			if (run && climb) run.climbs = run.climbs.filter((c) => c.id !== climb);
		}
		this.refusedWrites = [];
		this.refused = '';
		this.#store();
	}

	#queue(method: Write['method'], url: string, body?: unknown) {
		this.#known.add(url);
		this.writes = [...this.writes.filter((w) => w.url !== url), { seq: ++this.#seq, method, url, body }];
		this.#store();
		void this.flush();
	}

	// The phone keeps the open run until it is finished or discarded, so the
	// app reopens without a signal. A full or blocked storage only costs that.
	#store() {
		const run = this.run;
		if (!run) return;
		try {
			this.#adopt(run.id);
			const steps = new Set(stepsOf(run).map((s) => s.id));
			const opened = Object.fromEntries([...this.#openedAt].filter(([step]) => steps.has(step)));
			const drafts = Object.fromEntries([...this.#drafts].filter(([step]) => steps.has(step)));
			const stored: Stored = {
				v: storedVersion,
				run: $state.snapshot(run) as Run,
				writes: $state.snapshot(this.writes),
				refusedWrites: $state.snapshot(this.refusedWrites),
				opened,
				drafts,
				journal: $state.snapshot(this.journal) ?? undefined
			};
			localStorage.setItem(storageKey(run.id), JSON.stringify(stored));
			this.storageFailed = false;
		} catch {
			// The queue in memory still sends. An older copy must not stay, or a
			// reload would replay it over what was written since.
			this.storageFailed = true;
			try {
				localStorage.removeItem(storageKey(run.id));
			} catch {
			}
		}
	}

	// Another tab on the same run shares the phone's copy, so its writes are
	// taken in before this tab's queue overwrites them.
	#adopt(id: string) {
		for (const w of readStored(id)?.writes ?? []) {
			if (this.#known.has(w.url)) continue;
			this.#known.add(w.url);
			this.writes = [...this.writes, { ...w, seq: ++this.#seq }];
		}
	}

	#refuse(w: Write, message: string) {
		this.refused = message;
		this.refusedWrites = [...this.refusedWrites.filter((r) => r.url !== w.url), { ...w, message }];
	}

	// The body is queued again from the merge, so its next send names the new revision.
	async #catchUp(runId: string): Promise<boolean> {
		try {
			const server = await request<Run>('GET', `/api/v1/runs/${runId}`);
			if (this.run?.id !== runId) return false;
			const local = $state.snapshot(this.run) as Run;
			const merged = mergeServer(local, server, $state.snapshot(this.writes));
			this.run.sections = merged.sections;
			this.run.sets = merged.sets;
			this.run.climbs = merged.climbs;
			this.run.revision = server.revision;
			this.saveBody();
			return true;
		} catch {
			return false;
		}
	}

	// settle waits for every queued write, and says whether they all went.
	async settle(): Promise<boolean> {
		this.stalled = false;
		for (let tries = 0; this.writes.length && tries < 50; tries++) {
			await this.flush();
			if (this.stalled) return false;
			if (this.writes.length) await new Promise((r) => setTimeout(r, 200));
		}
		return !this.writes.length;
	}

	// flush sends one write at a time, the body first, so a step the body adds
	// exists before its sets arrive. It stops at the first write that could
	// not reach the server and tries again on the next trigger.
	async flush() {
		if (this.#flushing || !this.run) return;
		this.#flushing = true;
		const runId = this.run.id;
		const bodyUrl = `/api/v1/runs/${runId}`;
		let conflicts = 0;
		try {
			while (this.writes.length && this.run?.id === runId) {
				const w = this.writes.find((x) => x.url === bodyUrl) ?? this.writes[0];
				const { seq, method, url, body } = $state.snapshot(w);
				const revision = this.run.revision;
				const sent = url === bodyUrl && revision !== undefined ? { ...(body as unknown as Record<string, unknown>), revision } : body;
				try {
					const done = await request<Partial<Run> | undefined>(method, url, sent, AbortSignal.timeout(10_000));
					this.refusedWrites = this.refusedWrites.filter((r) => r.url !== url);
					if (url === bodyUrl && typeof done?.revision === 'number' && this.run?.id === runId) this.run.revision = done.revision;
				} catch (e) {
					if (!(e instanceof RequestFailed)) {
						this.stalled = true;
						return;
					}
					if (e.status === 409 && url === bodyUrl) {
						if (++conflicts > 3 || !(await this.#catchUp(runId))) {
							this.stalled = true;
							return;
						}
						continue;
					}
					if (e.status !== 404 && e.status !== 422) {
						this.stalled = true;
						return;
					}
					if (e.status === 404 && method === 'DELETE') {
					} else if (e.status === 404 && url !== bodyUrl && /\/(sets|climbs\/[^/]+)$/.test(url) && !this.#resent.has(seq)) {
						// The step may only be missing because the body never got there.
						this.#resent.add(seq);
						this.saveBody();
						continue;
					} else {
						this.#refuse({ seq, method, url, body }, e.error.message);
					}
				}
				if (this.run?.id !== runId) return;
				this.stalled = false;
				this.writes = this.writes.filter((x) => x.seq !== seq);
				this.#store();
			}
		} finally {
			this.#flushing = false;
			// Another run opened while a write was in flight, and its load could
			// not start a flush of its own.
			if (this.run && this.run.id !== runId && this.writes.length) void this.flush();
		}
	}
}

// mergeServer puts the server's copy of a run under this phone's. Steps the
// server has and the phone lacks come back, even one the phone deleted, since
// a restored step is better than a lost set. Sets and climbs the phone still
// has to send stay as they are; the rest follow the server.
function mergeServer(local: Run, server: Run, writes: Write[]): Run {
	const have = new Set(stepsOf(local).map((s) => s.id));
	const offers = new Set([
		...local.sections.flatMap((s) => s.items.flatMap((i) => (i.choice ? [i.choice.id] : []))),
		...stepsOf(local).flatMap((s) => (s.from_choice ? [s.from_choice.id] : []))
	]);
	for (const from of server.sections) {
		for (const item of from.items) {
			if (item.step ? have.has(item.step.id) : offers.has(item.choice.id)) continue;
			let into = local.sections.find((s) => s.name === from.name);
			if (!into) local.sections.push((into = { name: from.name, notes: from.notes, items: [] }));
			into.items.push(item);
		}
	}
	const queued = (re: RegExp) => new Set(writes.flatMap((w) => re.exec(w.url)?.[1] ?? []));
	const setSteps = queued(/\/steps\/([^/]+)\/sets$/);
	const climbIds = queued(/\/climbs\/([^/]+)$/);
	const known = new Set(stepsOf(server).map((s) => s.id));
	local.sets = [
		...local.sets.filter((s) => setSteps.has(s.step) || !known.has(s.step)),
		...server.sets.filter((s) => !setSteps.has(s.step))
	];
	local.climbs = [
		...local.climbs.filter((c) => climbIds.has(c.id) || !known.has(c.step)),
		...server.climbs.filter((c) => !climbIds.has(c.id))
	];
	return local;
}

export const openRun = new OpenRun();

addEventListener('online', () => void openRun.flush());
// iOS can close a backgrounded app without a blur, so a field still being
// typed in is blurred on the way out and its change handler saves it.
document.addEventListener('visibilitychange', () => {
	if (document.visibilityState === 'visible') void openRun.flush();
	else (document.activeElement as HTMLElement | null)?.blur();
});

export type StartBody = { scheduled: string; template: string } | { template: string } | { name: string };

// startRun makes the run on the phone and shows it at once. Its first write is
// the PUT that makes it on the server, retried like any other, so a start with
// no signal costs nothing and a second send makes no second run. It waits a
// moment for the first send, so a run that reaches the server is there when
// Today reads the list.
export async function startRun(body: StartBody): Promise<Run> {
	const t = 'template' in body ? await templateOn(body.template) : null;
	const zone = localStorage.getItem('passion-zone') ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
	const now = new Date();
	const run: Run = {
		id: newId(),
		template: t?.id ?? null,
		scheduled: 'scheduled' in body ? body.scheduled : null,
		name: t?.name ?? ('name' in body ? body.name.trim() : ''),
		plan: t ? structuredClone(t.sections) : null,
		sections: t ? toRunSections(t.sections) : [],
		started_at: now.toISOString(),
		timezone: zone,
		local_date: localToday(zone, now),
		finished_at: null,
		elapsed_seconds: null,
		place: null,
		notes: null,
		bodyweight_kg: null,
		revision: 0,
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
	// The last run's unsent writes stay stored, and go when it opens again.
	openRun.use(run);
	openRun.saveBody();
	let timer: ReturnType<typeof setTimeout>;
	await Promise.race([openRun.flush(), new Promise((r) => (timer = setTimeout(r, 2000)))]);
	clearTimeout(timer!);
	return run;
}

function toRunSections(sections: Section[]): RunSection[] {
	return structuredClone(sections).map((s) => ({
		...s,
		items: s.items.map((item) =>
			item.step
				? { step: { ...item.step, id: newId(), status: null, run_notes: null, elapsed_seconds: null } }
				: { choice: { ...item.choice, id: newId(), skipped: false } }
		)
	}));
}
