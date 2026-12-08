<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { request } from './api';
	import { tone } from './audio';
	import { sideCount } from './exercise';
	import TargetHint from './TargetHint.svelte';
	import Icon from './Icon.svelte';
	import { isFinished, nextStop, setsOf, stepsOf, type HistorySession } from './run';
	import { openRun } from './runState.svelte';
	import RunPage, { type PlayerProps } from './RunPage.svelte';
	import Stepper from './Stepper.svelte';
	import { loadLabel, startLoad, type SideLoad } from './sideLoad';
	import Sheet from './Sheet.svelte';
	import TimerFlap from './TimerFlap.svelte';
	import { plural } from './text';
	import { at, canTime, comeBack, elapsed, endSet, jump, newClock, reading, repSeconds, rows, skipTo, startOf, timedRows, timeline, togglePause } from './timeline';
	import { readTimers, writeTimers, type Timed } from './timerStore';

	let { step, next, nextHref, last, menu, error, leaving, skip }: PlayerProps = $props();

	const runId = $derived(openRun.run!.id);
	let timed = $state<Timed | null>(null);
	const phases = $derived(timeline(step, timed?.extra));
	const logged = $derived(setsOf(openRun.run!, step.id));

	// A skip or End set that lands on the end is the person ending the step,
	// not the timer running out.
	let cut = false;

	// The page keeps this step's last look while auto-next opens the next one.
	let advancing = $state(false);

	// A per-side set logs two rows, one for each side.
	const sides = $derived(sideCount(step));
	// With split on, weight is the Left load and right the Right load.
	let weight = $state<number | null>(null);
	let right = $state<number | null>(null);
	let split = $state(false);
	const load = $derived<SideLoad>(split ? { weight, right } : { weight });
	const weightLabel = $derived(loadLabel(load));
	let touched = false;
	let target = $state<SideLoad | null>(null);
	let past = $state<HistorySession[]>([]);

	function setLoad(l: SideLoad) {
		weight = l.weight;
		split = l.right !== undefined;
		right = l.right ?? null;
	}

	// A step on another exercise keeps no history of the one before.
	$effect(() => {
		const exercise = step.exercise;
		let current = true;
		past = [];
		request<{ sessions: HistorySession[] }>('GET', `/api/v1/exercises/${exercise}/history`)
			.then((h) => {
				if (current) past = h.sessions.filter((s) => s.sets.length);
			})
			.catch(() => {});
		return () => (current = false);
	});

	// The load follows the target, else last time, once they arrive, until the
	// person sets one.
	$effect(() => {
		const last = past[0]?.sets[0]?.exercise === step.exercise ? past[0].sets : undefined;
		const aim = target;
		if (untrack(() => timed || touched || logged.length || (!last && !aim))) return;
		setLoad(startLoad(sides === 2, [], last, aim));
	});
	let weighing = $state(false);
	let now = $state(Date.now());

	$effect.pre(() => {
		const stored = readTimers(runId).timed;
		const mine = stored?.step === step.id && !isFinished(step) ? stored : null;
		timed = mine && untrack(() => back(mine));
		now = Date.now();
		cut = false;
		touched = false;
		setLoad(mine ? { weight: mine.weight, ...(mine.right !== undefined && { right: mine.right }) } : untrack(() => startLoad(sides === 2, logged, undefined)));
		return leave;
	});

	// Leaving the timer, for another screen or another app, holds it before the
	// next hang. It is read from storage, as the page may already show another
	// step.
	function leave() {
		const t = readTimers(runId).timed;
		if (!t || t.leftAt !== undefined || t.clock.pausedAt !== null) return;
		const away = { ...t, leftAt: elapsed(t.clock, Date.now()) };
		writeTimers(runId, { ...readTimers(runId), timed: away });
		if (timed?.step === t.step) timed = away;
	}

	// back is the timer on the person's return: a hang held while they were
	// away starts after its prep.
	function back(t: Timed): Timed {
		if (t.leftAt === undefined) return t;
		const { clock, prep } = comeBack(step, timeline(step, t.extra), t.clock, Date.now(), t.leftAt);
		const next = { ...t, clock, prep: prep ?? t.prep, leftAt: undefined };
		writeTimers(runId, { ...readTimers(runId), timed: next });
		return next;
	}

	$effect(() => {
		const seen = () => {
			if (document.visibilityState === 'hidden') return leave();
			const t = readTimers(runId).timed;
			if (timed && t?.step === timed.step) {
				timed = back(t);
				now = Date.now();
			}
		};
		document.addEventListener('visibilitychange', seen);
		return () => document.removeEventListener('visibilitychange', seen);
	});

	$effect(() => {
		if (!timed || timed.clock.pausedAt !== null) return;
		const tick = setInterval(() => (now = Date.now()), 200);
		return () => clearInterval(tick);
	});

	const ms = $derived(timed ? reading(phases, timed.clock, now, timed.leftAt) : 0);
	const pos = $derived(at(phases, ms));
	const phase = $derived(phases[pos.index]);
	const upcoming = $derived(phases[pos.index + 1]);
	// A rest whose skip kept the prep at its end shows as the prep.
	const kind = $derived(phase && timed?.prep === pos.index ? 'prep' : phase?.kind);

	// Each block logs a row once its hangs are over, even if the phone slept
	// through it.
	$effect(() => {
		if (!timed) return;
		const done = rows(phases, ms, timed.short);
		if (done.length > logged.length) log(done);
		if (pos.index >= phases.length) ranOut();
	});

	// When the last hang runs out on its own, a fresh timed step that comes
	// next starts with its own prep, so a routine runs with no touch. A timer
	// that ran out long ago, while the phone slept, only finishes.
	function ranOut() {
		const late = ms - startOf(phases, phases.length) > 2000;
		const run = openRun.run!;
		const after = nextStop(run, step.id)?.step;
		const steps = stepsOf(run);
		stop();
		if (cut || late || !after || after.kind !== 'timed_reps' || !canTime(after) || setsOf(run, after.id).length) return;
		if (steps.indexOf(after) < steps.indexOf(step)) return;
		advancing = true;
		writeTimers(runId, { ...readTimers(runId), timed: { step: after.id, clock: newClock(Date.now()), short: {}, weight, ...(sideCount(after) === 2 && split && { right }) } });
		void goto(nextHref).finally(() => (advancing = false));
	}

	// A tick in each of the last three seconds of a phase, and a high tone as
	// a hang starts. A key per sound plays each one once.
	let played = '';
	$effect(() => {
		if (!timed || !phase || timed.clock.pausedAt !== null) return;
		const secs = Math.ceil(pos.left / 1000);
		const key = `${pos.index}:${secs}`;
		if (key === played) return;
		const fresh = phase.ms - pos.left < 1000;
		if (fresh && phase.kind === 'hang') {
			tone(1046, 300);
			navigator.vibrate?.(300);
		} else if (fresh) {
			tone(523, 200);
			navigator.vibrate?.(150);
		} else if (secs <= 3) tone(784, 80);
		played = key;
	});

	function save(next: Timed | null) {
		timed = next;
		now = Date.now();
		writeTimers(runId, { ...readTimers(runId), timed: next });
	}

	function log(done: number[]) {
		openRun.setSets(step, timedRows(step, phases, done, logged, weight, split ? right : undefined));
	}

	function stop() {
		save(null);
		openRun.finish(step);
	}

	// A step with rows already logged starts at the block after them, and
	// keeps the reps those rows logged.
	function start() {
		const t = Date.now();
		let clock = newClock(t);
		const first = phases.findIndex((p) => p.block === logged.length && p.kind === 'hang');
		if (logged.length && first > 0) clock = jump(clock, t, startOf(phases, first));
		const short = Object.fromEntries(logged.map((s, i) => [i, s.reps ?? 0]));
		save({ step: step.id, clock, short, weight, ...(split && { right }) });
	}

	function pause() {
		save({ ...timed!, clock: togglePause(timed!.clock, Date.now()) });
	}

	// A skipped hang ends where it was held, so its row logs that time.
	function skipPhase() {
		const t = Date.now();
		const here = at(phases, elapsed(timed!.clock, t));
		cut = here.index + 1 >= phases.length;
		if (phases[here.index]?.kind === 'hang') {
			const extra = timed!.extra ?? {};
			save({ ...timed!, extra: { ...extra, [here.index]: (extra[here.index] ?? 0) - here.left } });
		} else {
			const to = skipTo(step, phases, here.index, here.left);
			const kept = to < startOf(phases, here.index + 1);
			save({ ...timed!, clock: jump(timed!.clock, t, to), prep: kept ? here.index : timed!.prep });
		}
	}

	function addRest() {
		const extra = timed!.extra ?? {};
		save({ ...timed!, extra: { ...extra, [pos.index]: (extra[pos.index] ?? 0) + 30_000 } });
	}

	function cutSet() {
		const { clock, short } = endSet(phases, timed!.clock, Date.now(), timed!.short);
		cut = at(phases, elapsed(clock, Date.now())).index >= phases.length;
		save({ ...timed!, clock, short });
	}

	function endExercise() {
		const done = rows(phases, ms, timed!.short, true);
		if (done.length > logged.length) log(done);
		stop();
	}

	async function endSession() {
		endExercise();
		await goto(`/run/${runId}/finish`);
	}

	const words = { prep: 'Prep', hang: 'Work', rest: 'Rest' };

	// The flip cards on each field.
	const cards = {
		run: { card: 'bg-[#0f2a1c]', digit: 'text-rest-on-hero', split: 'bg-run' },
		prep: { card: 'bg-prep-card', digit: 'text-prep-digit', split: 'bg-prep' },
		hang: { card: 'bg-on-hang', digit: 'text-hang-digit', split: 'bg-hang' },
		rest: { card: 'bg-rest-plate', digit: 'text-rest-glyph', split: 'bg-rest-field' }
	};

	const s = (secs: number | null) => `${secs ?? 0} s`;

	const finished = $derived(isFinished(step) && !leaving && !advancing);
	const setsLogged = $derived(Math.floor(logged.length / sides));
	const paused = $derived(timed?.clock.pausedAt != null);
	const repsDone = $derived(phase ? (phase.kind === 'rest' ? phase.rep : phase.rep - 1) : 0);
	const setOver = $derived(phase?.kind === 'rest' && phase.rep === step.reps && upcoming?.set !== phase.set);
	const setsDone = $derived(phase ? (setOver ? phase.set : phase.set - 1) : 0);

	// Before Start the digits show what counts down first: the prep, which runs
	// once, unless Continue skips it.
	const prepFirst = $derived(!logged.length && (step.prep_seconds ?? 0) > 0);

	const status = $derived.by(() => {
		if (!timed || !phase) return setsLogged ? `Ready · ${setsLogged} of ${step.sets} logged` : prepFirst ? `Ready · Prep, then ${s(repSeconds(step, 1))} work` : 'Ready';
		// On a per-side step a hang names its side instead of "Work", so the
		// line stays one line.
		if (kind === 'prep') {
			const side = (phase.kind === 'prep' ? phase : upcoming)?.side;
			return side ? `Prep · ${side}` : 'Prep';
		}
		const word = phase.kind === 'hang' && phase.side ? phase.side : words[phase.kind];
		return `${word} · Rep ${phase.rep} of ${step.reps}`;
	});

	const secs = $derived(timed && phase ? Math.ceil(pos.left / 1000) : prepFirst ? step.prep_seconds! : repSeconds(step, 1));
	const clock = $derived(secs >= 60 ? `${Math.floor(secs / 60)}${String(secs % 60).padStart(2, '0')}` : String(secs));
	const look = $derived(timed && kind ? cards[kind] : cards.run);
	const ready = $derived(!timed && !finished);
</script>

{#snippet bar(label: string, at: number, of: number, done: number)}
	<div class="flex h-10 items-center gap-[18px]">
		<span class="min-w-[92px] shrink-0 text-xl font-semibold text-(--fg2)">
			{label} <b class="mx-px font-[family-name:var(--font-digits)] text-[34px] leading-none font-bold text-(--fg)">{at}</b>/{of}
		</span>
		<span class="flex flex-1 gap-1.5" aria-hidden="true">
			{#each { length: of }, i (i)}
				<i class="h-3 flex-1 rounded-full bg-current {i < done ? '' : i === done && timed ? 'opacity-55' : 'opacity-20'}"></i>
			{/each}
		</span>
	</div>
{/snippet}

<RunPage
	{step}
	sounds
	look={timed && kind ? kind : 'run'}
	{next}
	menu={timed
		? [
				{ label: 'End set', onclick: cutSet },
				{ label: 'End exercise', onclick: endExercise },
				{ label: 'Add set', onclick: () => openRun.addSet(step) },
				...menu.map((m) => (m.label === 'Finish session' ? { ...m, onclick: endSession } : m))
			]
		: [{ label: 'Add set', onclick: () => openRun.addSet(step) }, ...menu]}
	{error}
	band={timed && phase ? 1 - pos.left / phase.ms : null}
	done={finished ? { href: nextHref, last } : null}
	skip={timed ? skipPhase : skip}
>
	{#if finished}
		<div class="flex flex-1 flex-col items-center justify-center gap-3.5 pb-10">
			<span class="flex size-[132px] items-center justify-center rounded-full bg-tint text-on-tint"><Icon name="check" size="64px" stroke={3} /></span>
			<span class="text-[17px] font-bold text-(--fg2)">{setsLogged} of {step.sets} {step.sets === 1 ? 'set' : 'sets'} logged</span>
		</div>
	{:else}
		<!-- The digits take what the other rows leave (240 px of them),
		     and keep that height whatever the count, so nothing moves while it runs. -->
		<div class="flex min-h-0 flex-1 flex-col [container-type:size]">
			<p class="mt-8 shrink-0 text-center font-[family-name:var(--font-digits)] text-[17px] leading-none font-bold tracking-[0.08em] text-(--fg2) uppercase">{status}</p>
			<div
				class="mt-3 flex shrink-0 items-end justify-center gap-2 [--h:clamp(100px,calc(100cqh-240px),min(260px,62vw))] {paused ? 'opacity-55' : ''}"
				role="img"
				aria-live="off"
				aria-label="{plural(secs, 'second')}{timed ? ' left' : ''}"
			>
				<!-- A hidden twin of the unit keeps the digits on the centre line. -->
				{#if secs < 60}
					<span class="invisible mr-0.5 pb-5 font-[family-name:var(--font-digits)] text-[44px] leading-none font-bold" aria-hidden="true">s</span>
				{/if}
				{#each clock.split('') as digit, i (i)}
					{#if secs >= 60 && i === clock.length - 2}
						<div class="flex w-4 flex-col items-center gap-[calc(var(--h)*0.127)] self-center" aria-hidden="true">
							<i class="size-4 rounded-full bg-current {look.digit}"></i>
							<i class="size-4 rounded-full bg-current {look.digit}"></i>
						</div>
					{/if}
					<TimerFlap {digit} wide={clock.length === 1} {look} />
				{/each}
				{#if secs < 60}
					<span class="ml-0.5 pb-5 font-[family-name:var(--font-digits)] text-[44px] leading-none font-bold">s</span>
				{/if}
			</div>

			<div class="mt-4 flex flex-col gap-1.5 px-6">
				{@render bar('Set', phase?.set ?? Math.min(setsLogged + 1, step.sets ?? 1), step.sets ?? 1, timed ? setsDone : setsLogged)}
				{@render bar('Rep', timed && phase ? (phase.kind === 'rest' ? Math.min(phase.rep, step.reps ?? 1) : phase.rep) : 1, step.reps ?? 1, timed ? repsDone : 0)}
			</div>

			{#if step.target_pct}{#key step.id}<TargetHint {step} bodyweight={openRun.run!.bodyweight_kg} bind:target />{/key}{/if}

			<!-- The chip keeps its row while running with no weight, so the digits keep their size. -->
			<div class="mt-3 mb-4 flex justify-center">
				{#if ready}
					<button type="button" class="run-tag" aria-label={weight || split ? `Added weight ${weightLabel}` : undefined} onclick={() => {
							touched = true;
							weighing = true;
						}}>
						<Icon name="dumbbell" size="17px" stroke={2.2} />{weightLabel}
					</button>
				{:else}
					<span class="run-tag {weight || split ? '' : 'invisible'}">
						<Icon name="dumbbell" size="17px" stroke={2.2} />{weightLabel}
					</span>
				{/if}
			</div>
		</div>
	{/if}

	<Sheet bind:open={weighing} title="Added weight" eyebrow={step.name}>
		<div class="flex flex-col gap-2.5">
			{#if sides === 2}
				<button
					type="button"
					role="switch"
					aria-checked={split}
					class="flex min-h-[52px] items-center justify-between gap-3 rounded-2xl bg-surface px-4 text-left text-[15px] font-semibold shadow-card-sm"
					onclick={() => {
						touched = true;
						split = !split;
						if (split) right = weight;
					}}
				>
					Different per side
					<span class="flex h-8 w-14 shrink-0 items-center rounded-full p-1 {split ? 'justify-end bg-tint' : 'bg-well'}">
						<i class="size-6 rounded-full {split ? 'bg-on-tint' : 'bg-ink-3'}"></i>
					</span>
				</button>
			{/if}
			{#if split}
				<Stepper label="Left kg" step={2.5} min={-200} placeholder="–" bind:value={weight} />
				<Stepper label="Right kg" step={2.5} min={-200} placeholder="–" bind:value={right} />
			{:else}
				<Stepper label="kg" step={2.5} min={-200} placeholder="–" bind:value={weight} />
			{/if}
		</div>
	</Sheet>

	{#snippet buttons()}
		{#if !timed}
			<button type="button" class="run-btn bg-tint text-on-tint" onclick={start}>
				<span class="run-icon"><Icon name="play" size="16px" /></span>{logged.length ? 'Continue' : 'Start'}
			</button>
		{:else}
			<button
				type="button"
				class="run-btn {paused && phase?.kind !== 'hang' ? 'bg-tint text-on-tint' : 'bg-(--fg) text-(--field)'}"
				aria-label={paused ? 'Resume' : 'Pause'}
				onclick={pause}
			>
				<Icon name={paused ? 'play' : 'pause'} size="36px" stroke={3.4} />
			</button>
			{#if kind === 'rest'}
				<button type="button" class="run-chip pl-[18px]" onclick={addRest}>+30 s</button>
			{/if}
		{/if}
	{/snippet}
</RunPage>
