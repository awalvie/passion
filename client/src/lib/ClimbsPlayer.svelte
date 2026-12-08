<script lang="ts">
	import { tick, untrack } from 'svelte';
	import ClockInput from './ClockInput.svelte';
	import { withoutLastSend } from './climbSend';
	import { loadGrades, scaleFor, type Grades } from './grades';
	import Icon from './Icon.svelte';
	import { newId } from './id';
	import type { Account } from './plan';
	import {
		angles,
		boards,
		climbsOf,
		climbWord as word,
		disciplines,
		isFinished,
		ropes,
		settings,
		stepsOf,
		type Climb,
		type ClimbFields,
		type Discipline,
		type Go,
		type RunStep
	} from './run';
	import { openRun } from './runState.svelte';
	import RunPage, { type PlayerProps } from './RunPage.svelte';
	import Segmented from './Segmented.svelte';
	import Select from './Select.svelte';
	import Sheet from './Sheet.svelte';
	import { formatClock } from './timerStore';
	import Toast from './Toast.svelte';

	let { step, next, nextHref, last, menu, error, leaving, leave, skip }: PlayerProps = $props();

	const logged = $derived(climbsOf(openRun.run!, step.id));

	let info = $state<{ grades: Grades; account: Account } | null>(null);
	$effect(() => {
		loadGrades()
			.then((g) => (info = g))
			.catch(() => {});
	});

	// The climb on the card. It reaches the server at its first try, and stays
	// the current one until "Add climb", so after a reload the last climb of
	// an unfinished step is current again.
	type Current = { id: string; grade: string | null; goes: Go[]; seconds: number | null; focus: string | null; notes: string | null; stars: number | null; label: string | null };
	let cur = $state<Current>({ id: '', grade: null, goes: [], seconds: null, focus: null, notes: null, stars: null, label: null });
	// The bar sets every new climb, and starts from the last one logged in
	// this step, else in the nearest earlier step. Climbs carry no timestamp, so
	// session order stands in for when they were logged.
	let discipline = $state<Discipline>('boulder');
	let setting = $state<keyof typeof settings>('indoor');
	let rope = $state<keyof typeof ropes>('lead');
	let board = $state<keyof typeof boards>('none');
	let angle = $state<number | null>(null);
	// A board is only for a boulder in a gym.
	const onBoard = $derived(discipline === 'boulder' && setting === 'indoor' && board !== 'none');
	const fresh = (grade: string | null): Current => ({ id: newId(), grade, goes: [], seconds: null, focus: null, notes: null, stars: null, label: null });
	const resume = (c: Climb): Current => ({ id: c.id, grade: c.grade, goes: [...c.goes], seconds: c.seconds, focus: c.focus, notes: c.notes, stars: c.stars, label: c.label ?? null });
	// A bar that starts from defaults asks for a look until it is opened or a
	// climb is logged.
	let looked = $state(true);
	$effect.pre(() => {
		const id = step.id;
		untrack(() => {
			const end = climbsOf(openRun.run!, id).at(-1);
			const draft = openRun.draft(id);
			cur = draft ? { stars: null, label: null, ...draft, goes: [] } : end && !isFinished(step) ? resume(end) : fresh(end?.grade ?? null);
			const order = stepsOf(openRun.run!).map((s) => s.id);
			const before = order.slice(0, order.indexOf(id));
			const bar = end ?? before.map((s) => climbsOf(openRun.run!, s).at(-1)).findLast(Boolean);
			discipline = bar?.discipline ?? 'boulder';
			setting = bar?.setting ?? 'indoor';
			rope = (bar?.rope_style as keyof typeof ropes | null) ?? 'lead';
			board = (bar?.board as keyof typeof boards | null) ?? 'none';
			angle = bar?.angle ?? null;
			looked = !!bar;
		});
	});
	const ungraded = $derived(info?.grades.ungraded ?? []);
	// The ungraded labels lead the strip, before the easiest grade.
	const gradesFor = (d: Discipline) => (info ? [...ungraded, ...(scaleFor(info.grades, info.account, d === 'boulder')?.grades ?? [])] : []);
	const gradeList = $derived(gradesFor(discipline));

	// The scale a grade belongs to: none for an ungraded label or no grade.
	// Before the scales load, as offline, a grade kept from an earlier climb
	// keeps that climb's scale.
	function systemFor(d: Discipline, grade: string | null) {
		if (!grade) return null;
		if (!info) return logged.findLast((l) => l.grade === grade)?.grade_system ?? null;
		if (info.grades.ungraded.includes(grade)) return null;
		return scaleFor(info.grades, info.account, d === 'boulder')?.system ?? null;
	}

	const ended = $derived(logged.filter((c) => c.id !== cur.id));
	const sends = $derived(ended.filter((c) => c.sent).length);

	function save(c: Current) {
		const had = logged.find((l) => l.id === c.id);
		openRun.putClimb(step, c.id, {
			step: step.id,
			position: had?.position ?? Math.max(-1, ...logged.map((l) => l.position)) + 1,
			discipline,
			setting,
			board: onBoard ? board : null,
			angle: onBoard ? angle : null,
			rope_style: discipline === 'boulder' ? null : rope,
			grade: c.grade,
			grade_system: systemFor(discipline, c.grade),
			goes: [...c.goes],
			seconds: c.seconds,
			stars: c.stars,
			label: c.label,
			focus: c.focus,
			notes: c.notes
		});
		if (openRun.draft(step.id)) openRun.setDraft(step.id, null);
	}

	// A climb with no try has no place on the server yet, so what is set on it
	// waits on the phone and survives the app being closed.
	function keep() {
		if (cur.goes.length) return save(cur);
		const { goes: _g, ...draft } = $state.snapshot(cur);
		openRun.setDraft(step.id, draft);
	}

	// A logged climb is written again whole, with what changed.
	function rewrite(c: Climb, changes: Partial<ClimbFields>) {
		const { id, exercise: _e, sent: _s, ...fields } = c;
		openRun.putClimb(step, id, { ...fields, ...changes });
	}

	let editing = $state<string | null>(null);
	// The climb whose time field the sheet opened. A climb with a time shows it.
	let timing = $state<string | null>(null);
	const editingClimb = $derived(editing === null || editing === cur.id ? null : logged.find((c) => c.id === editing));
	const editingNumber = $derived(editing === cur.id ? ended.length + 1 : ended.findIndex((c) => c.id === editing) + 1);

	function setNote(key: 'focus' | 'notes' | 'label', text: string) {
		const value = text.trim() || null;
		if (editingClimb) return rewrite(editingClimb, { [key]: value });
		cur[key] = value;
		keep();
	}

	// A second tap on the picked star count clears it.
	function setStars(n: number) {
		const c = editingClimb ?? cur;
		const stars = c.stars === n ? null : n;
		if (editingClimb) return rewrite(editingClimb, { stars });
		cur.stars = stars;
		keep();
	}

	function setSeconds(seconds: number | null) {
		if (editingClimb) {
			if (seconds !== editingClimb.seconds) rewrite(editingClimb, { seconds });
			return;
		}
		if (seconds === cur.seconds) return;
		cur.seconds = seconds;
		keep();
	}

	// A count changed in the sheet keeps the order of the goes it leaves, and
	// a climb keeps at least one go.
	function setCount(kind: Go, n: number) {
		const c = editingClimb ?? cur;
		const goes = [...c.goes];
		const have = goes.filter((g) => g === kind).length;
		if (n < 0 || (n === 0 && goes.length === have)) return;
		if (n > have) goes.push(kind);
		else goes.splice(goes.lastIndexOf(kind), 1);
		keepSend(() => {
			if (editingClimb) return rewrite(editingClimb, { goes });
			cur.goes = goes;
			save(cur);
		});
	}

	function setGrade(c: Climb, g: string) {
		const grade = c.grade === g ? null : g;
		rewrite(c, { grade, grade_system: systemFor(c.discipline, grade) });
	}

	// Blurs first, as Sheet does, so a note typed into the deleted climb does
	// not land on the climb on the card.
	function remove(c: Climb) {
		(document.activeElement as HTMLElement | null)?.blur();
		editing = null;
		keepSend(() => openRun.removeClimb(step, c.id));
	}

	function go(kind: Go) {
		added = null;
		keepSend(() => {
			cur.goes.push(kind);
			save(cur);
		});
	}

	// A row leaving the list, or a Tries row that wraps, would move Send out
	// from under the thumb. The list turns off the browser's own scroll
	// anchoring, which Safari lacks, so this is the only correction.
	function keepSend(change: () => void) {
		undoNote = '';
		const was = sendButton.getBoundingClientRect().bottom;
		change();
		void tick().then(() => (scroller.scrollTop += sendButton.getBoundingClientRect().bottom - was));
	}

	// The list sits above the card, which is taller than the view, so the view
	// is moved to keep Send in reach with the newest climb just above the card.
	let scroller: HTMLElement;
	let sendButton: HTMLElement;
	function park() {
		scroller.scrollTop += sendButton.getBoundingClientRect().bottom + 12 - scroller.getBoundingClientRect().bottom;
	}
	$effect(() => {
		void step.id;
		untrack(() => {
			// The player stays mounted from step to step, and so does the scroll.
			if (logged.length && !finished) park();
			else scroller.scrollTop = 0;
		});
	});

	// A second tap on the picked grade clears it: a climb may have no grade.
	function pick(g: string) {
		cur.grade = cur.grade === g ? null : g;
		keep();
	}

	// A boulder and a route use different scales, so a change between them
	// clears the grade.
	let changing = $state(false);
	function setDiscipline(d: Discipline) {
		if ((d === 'boulder') !== (discipline === 'boulder')) cur.grade = null;
		discipline = d;
		keep();
	}
	function setSetting(v: keyof typeof settings) {
		setting = v;
		keep();
	}
	const autoBelay = $derived(rope === 'auto_belay' || rope === 'auto_belay_rope');
	function setRope(v: keyof typeof ropes) {
		rope = v;
		keep();
	}
	function setBoard(v: string) {
		board = v as keyof typeof boards;
		keep();
	}
	function setAngle(v: string) {
		angle = v === '' ? null : Number(v);
		keep();
	}

	// The climb just logged is marked for a moment, until the new one has a go.
	let added = $state<string | null>(null);
	let addedTimer: ReturnType<typeof setTimeout> | undefined;
	// "Send and next" holds what the card was before its send, so Undo can
	// put it back. Any other change to the list lets the chance go.
	let undoNote = $state('');
	let undoTo: Current | null = null;
	$effect.pre(() => {
		void step.id;
		added = null;
		undoNote = '';
	});
	async function sendNext() {
		const was = $state.snapshot(cur);
		go('send');
		undoTo = was;
		undoNote = was.grade ? `${was.grade} sent` : 'Sent';
		await addClimb();
	}
	function undoSend() {
		const to = undoTo;
		const sent = to && logged.find((c) => c.id === to.id);
		undoNote = '';
		if (!to || !sent) return;
		const goes = withoutLastSend(sent.goes);
		cur = { ...to, goes };
		added = null;
		if (goes.length) save(cur);
		else {
			openRun.removeClimb(step, to.id);
			cur.id = newId();
			keep();
		}
	}
	async function addClimb() {
		added = cur.id;
		clearTimeout(addedTimer);
		addedTimer = setTimeout(() => (added = null), 2400);
		cur = fresh(cur.grade);
		await tick();
		park();
	}

	// A card left with a focus, a note or a time but no go was still climbed,
	// so Done logs it as one attempt.
	function done() {
		void leave(() => {
			if (!cur.goes.length && (cur.focus || cur.notes || cur.seconds)) {
				cur.goes.push('attempt');
				save(cur);
			}
			openRun.finish(step);
		});
	}

	// Keeps the picked grade, or the middle of the scale, in the middle of the
	// strip.
	function center(node: HTMLElement, _key: unknown) {
		const scroll = () => {
			const el = node.querySelector<HTMLElement>('[aria-pressed="true"]');
			const left = el ? el.offsetLeft + el.offsetWidth / 2 : node.scrollWidth / 2;
			node.scrollTo({ left: left - node.clientWidth / 2, behavior: 'smooth' });
		};
		requestAnimationFrame(scroll);
		return { update: () => requestAnimationFrame(scroll) };
	}

	const finished = $derived(isFinished(step) && !leaving);
	const check = $derived(!looked && !logged.length && !finished);
	const detail = $derived(
		discipline !== 'boulder'
			? ropes[rope]
			: setting === 'indoor'
				? onBoard
					? [boards[board], angle === null ? '' : `${angle}°`].filter(Boolean).join(' · ')
					: 'No board'
				: ''
	);
	const system = $derived(info ? (scaleFor(info.grades, info.account, discipline === 'boulder')?.system.toUpperCase() ?? '') : '');
</script>

{#snippet goDot(g: Go, n: number)}
	<span
		class="flex size-[30px] shrink-0 items-center justify-center rounded-full {g === 'send'
			? 'bg-rest-on-hero text-on-tint'
			: 'bg-white/14 font-[family-name:var(--font-digits)] text-[15px] font-bold'}"
	>
		{#if g === 'send'}<Icon name="check" size="15px" stroke={3} /><span class="sr-only">Send</span>{:else}<span class="sr-only">Attempt</span>{n}{/if}
	</span>
{/snippet}

{#snippet strip(selected: string | null, list: string[], onpick: (g: string) => void, big = false)}
	<div
		class="relative -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] [mask-image:linear-gradient(90deg,transparent,#000_24px,#000_calc(100%-24px),transparent)] {big
			? 'h-[76px]'
			: ''}"
		use:center={[selected, list.length]}
		role="group"
		aria-label="Grade"
	>
		{#each list as g (g)}
			{@const word = ungraded.includes(g)}
			<button
				type="button"
				class="shrink-0 rounded-xl font-bold {word ? 'px-3.5 text-[15px]' : 'px-2.5 font-[family-name:var(--font-digits)]'} {big
					? selected === g
						? `h-[72px] rounded-2xl ${word ? '' : 'min-w-[92px] text-[46px]'}`
						: `h-14 ${word ? '' : 'min-w-14 text-2xl'}`
					: `h-11 ${word ? '' : 'min-w-12 text-xl'}`} {selected === g ? 'bg-(--fg) text-on-tint' : 'bg-black/20 text-(--fg2)'}"
				aria-pressed={selected === g}
				onclick={() => onpick(g)}>{g}</button
			>
		{/each}
	</div>
{/snippet}

{#snippet count(kind: Go, label: string, n: number)}
	<div class="flex items-center gap-2 rounded-[18px] bg-surface p-2 pl-3">
		<span class="flex size-7 items-center justify-center rounded-full {kind === 'send' ? 'bg-rest-on-hero text-on-tint' : 'bg-white/14'}"
			><Icon name={kind === 'send' ? 'check' : 'plus'} size="14px" stroke={3} /></span
		>
		<span class="min-w-0 flex-1 truncate text-[15px] font-bold">{label}</span>
		<button type="button" class="flex size-11 items-center justify-center rounded-full bg-well" aria-label="One {(kind === 'send' ? 'send' : 'try')} less" onclick={() => setCount(kind, n - 1)}
			><Icon name="minus" size="18px" stroke={2.6} /></button
		>
		<span class="w-8 text-center font-[family-name:var(--font-digits)] text-2xl font-bold">{n}</span>
		<button type="button" class="flex size-11 items-center justify-center rounded-full bg-well" aria-label="One {(kind === 'send' ? 'send' : 'try')} more" onclick={() => setCount(kind, n + 1)}
			><Icon name="plus" size="18px" stroke={2.6} /></button
		>
	</div>
{/snippet}

<RunPage {step} {next} {menu} {error} done={finished ? { href: nextHref, last } : null} {skip}>
	<div bind:this={scroller} class="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-4 pt-6 pb-4 [overflow-anchor:none]">
		<button
			type="button"
			class="flex w-full shrink-0 items-center gap-3 rounded-[18px] bg-(--glass) py-2.5 pr-2.5 pl-3 text-left {check
				? 'shadow-[inset_0_0_0_2px_var(--tint)]'
				: ''}"
			onclick={() => {
				looked = true;
				changing = true;
			}}
		>
			<span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--glass) text-(--fg)"><Icon name="mountain" size="18px" stroke={2.4} /></span>
			<span class="min-w-0 flex-1">
				<b class="block truncate text-base text-(--fg)">{disciplines[discipline]} · {settings[setting]}</b>
				{#if detail}<span class="block truncate text-sm font-semibold text-(--fg2)">{detail}</span>{/if}
			</span>
			<span class="flex h-11 shrink-0 items-center rounded-full bg-(--fg) px-4 text-[15px] font-bold text-on-tint">{check ? 'Check first' : 'Change'}</span>
		</button>

		{#if ended.length}
			<b class="px-1 pt-1 text-[15px]">This step</b>
			<ol class="shrink-0 overflow-hidden rounded-[18px] bg-(--glass)">
				{#each ended as c, i (c.id)}
					<li class="{i ? 'shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]' : ''} {c.id === added ? 'climb-added' : ''}">
						<button type="button" class="flex min-h-16 w-full items-center gap-3 py-2.5 pr-3.5 pl-2.5 text-left" onclick={() => (editing = c.id)}>
							<span
								class="flex h-11 min-w-12 shrink-0 items-center justify-center rounded-xl px-1.5 font-[family-name:var(--font-digits)] text-xl font-bold {c.sent
									? 'bg-rest-on-hero text-on-tint'
									: 'bg-white/8 shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--fg)_30%,transparent)]'}">{c.grade ?? '–'}</span
							>
							<span class="min-w-0 flex-1">
								<b class="block text-base">{word(c)}{c.seconds ? ` · ${formatClock(c.seconds)}` : ''}{c.stars ? ` · ${c.stars} ${c.stars === 1 ? 'star' : 'stars'}` : ''}</b>
								{#if c.label}<span class="block truncate text-sm font-semibold text-(--fg2)">{c.label}</span>{/if}
								{#if c.notes || c.focus}<span class="block truncate text-sm font-semibold text-(--fg2)">{c.notes ?? `Focus: ${c.focus}`}</span>{/if}
							</span>
							<span class="flex gap-1" aria-hidden="true">
								{#each c.goes as g, j (j)}<i class="size-[9px] rounded-full {g === 'send' ? 'bg-rest-on-hero' : 'bg-(--fg2)/45'}"></i>{/each}
							</span>
						</button>
					</li>
				{/each}
			</ol>
		{/if}

		<div class="shrink-0 overflow-hidden rounded-[18px] bg-(--glass)">
			<div class="px-3.5 pt-3 pb-3.5">
				<p class="flex justify-between font-[family-name:var(--font-digits)] text-sm font-bold tracking-[0.1em] text-(--fg2)">
					<span>CLIMB {ended.length + 1}{system ? ` · ${system}` : ''}</span>
					{#if ended.length}<span>{sends} OF {ended.length} SENT</span>{/if}
				</p>
				<div class="mt-2">{@render strip(cur.grade, gradeList, pick, true)}</div>
				<button type="button" class="mt-1.5 flex min-h-11 w-full flex-wrap items-center gap-2 py-1 text-left" aria-label="{cur.goes.length} {cur.goes.length === 1 ? 'go' : 'goes'}, edit" onclick={() => (editing = cur.id)}>
					<span class="mr-1 text-[15px] font-bold text-(--fg2)">Tries</span>
					{#each cur.goes as g, i (i)}{@render goDot(g, i + 1)}{/each}
					<span
						class="flex size-[30px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-(--fg2)/60 font-[family-name:var(--font-digits)] text-[15px] font-bold text-(--fg2)"
						aria-hidden="true">{cur.goes.length + 1}</span
					>
					{#if cur.goes.length}<span class="ml-auto flex items-center gap-0.5 text-sm font-bold text-(--fg2)">Edit<Icon name="chevron-right" size="16px" stroke={2.6} /></span>{/if}
				</button>
				<div class="mt-3 grid grid-cols-2 gap-2.5">
					<button type="button" class="flex h-14 items-center justify-center gap-2 rounded-full bg-(--glass) text-[17px] font-bold" onclick={() => go('attempt')}>
						<span class="flex size-8 items-center justify-center rounded-full bg-white/10"><Icon name="plus" size="16px" stroke={2.8} /></span>Try
					</button>
					<button bind:this={sendButton} type="button" class="flex h-14 items-center justify-center gap-2 rounded-full bg-rest-on-hero text-[17px] font-bold text-on-tint" onclick={() => go('send')}>
						<span class="flex size-8 items-center justify-center rounded-full bg-black/10"><Icon name="check" size="16px" stroke={3} /></span>Send
					</button>
					<button type="button" class="col-span-2 flex h-14 items-center justify-center gap-2 rounded-full bg-surface text-[17px] font-bold text-ink" onclick={sendNext}>
						<span class="flex size-8 items-center justify-center rounded-full bg-well"><Icon name="check" size="16px" stroke={3} /></span>Send and next<Icon name="chevron-right" size="18px" stroke={2.6} />
					</button>
					{#if cur.goes.length}
						<button
							type="button"
							class="col-span-2 flex h-11 items-center justify-center gap-2 rounded-full text-[15px] font-bold shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--fg)_16%,transparent)]"
							onclick={() => {
								undoNote = '';
								void addClimb();
							}}
						>
							<Icon name="plus" size="16px" stroke={2.6} />Add climb
						</button>
					{/if}
				</div>
				<div class="mt-2.5 flex flex-col gap-2">
					{#each [['focus', 'target', 'Focus'], ['notes', 'notepad', 'Note']] as const as [key, icon, label] (key)}
						<button
							type="button"
							class="flex h-11 min-w-0 items-center gap-2 rounded-full px-1.5 text-left text-[15px] font-semibold shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--fg)_16%,transparent)] {cur[key]
								? 'text-(--fg)'
								: 'text-(--fg2)'}"
							aria-label={cur[key] ? `${label}: ${cur[key]}` : `Add a ${label.toLowerCase()}`}
							onclick={() => (editing = cur.id)}
						>
							<span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-(--glass)"><Icon name={icon} size="16px" stroke={2.4} /></span>
							<span class="min-w-0 flex-1 truncate pr-2">{cur[key] || label}</span>
						</button>
					{/each}
				</div>
			</div>
		</div>
	</div>

	<Sheet bind:open={() => editing !== null, (v) => !v && (editing = null)} title="Climb {editingNumber}" eyebrow={editingClimb ? word(editingClimb) : 'Now'}>
		{@const c = editingClimb ?? cur}
		<div class="flex flex-col gap-4 px-1">
			{#if editingClimb}
				<div class="flex flex-col gap-1.5">
					<span class="text-xs font-semibold text-ink-2">Grade</span>
					{@render strip(editingClimb.grade, gradesFor(editingClimb.discipline), (g) => setGrade(editingClimb!, g))}
				</div>
			{/if}
			{@render count('attempt', 'Tries', c.goes.filter((g) => g === 'attempt').length)}
			{@render count('send', 'Sends', c.goes.filter((g) => g === 'send').length)}
			<div class="flex flex-col gap-1.5">
				<span class="text-xs font-semibold text-ink-2">Stars</span>
				<Segmented label="Stars" items={[1, 2, 3].map((n) => ({ label: `${n}`, on: c.stars === n, onclick: () => setStars(n) }))} />
			</div>
			<label class="flex flex-col gap-1.5 text-xs font-semibold text-ink-2"
				>Label
				<input
					class="input"
					maxlength="40"
					placeholder="Green, door wall"
					value={c.label ?? ''}
					onchange={(e) => setNote('label', e.currentTarget.value)}
				/>
			</label>
			<label class="flex flex-col gap-1.5 text-xs font-semibold text-ink-2"
				>Focus
				<textarea
					class="min-h-20 resize-none rounded-[18px] bg-surface p-3.5 text-[15px] font-semibold text-ink outline-none placeholder:text-ink-3"
					placeholder="What to work on"
					value={c.focus ?? ''}
					onchange={(e) => setNote('focus', e.currentTarget.value)}
				></textarea>
			</label>
			<label class="flex flex-col gap-1.5 text-xs font-semibold text-ink-2"
				>Note
				<textarea
					class="min-h-24 resize-none rounded-[18px] bg-surface p-3.5 text-[15px] font-semibold text-ink outline-none placeholder:text-ink-3"
					placeholder="How did it go?"
					value={c.notes ?? ''}
					onchange={(e) => setNote('notes', e.currentTarget.value)}
				></textarea>
			</label>
			<!-- Sheet keeps its content mounted: closed, the field would write onto the next climb. -->
			{#if editing !== null && (c.seconds !== null || timing === editing)}
				<!-- Clearing the time must not swap the field out under the finger. -->
				<label class="flex flex-col gap-1.5 text-xs font-semibold text-ink-2" onfocusin={() => (timing = editing)}
					>Time on the wall
					{#key editing}
						<ClockInput bind:seconds={() => c.seconds, setSeconds} id="climb-time" autofocus={c.seconds === null} />
					{/key}
				</label>
			{:else}
				<button type="button" class="flex h-12 items-center justify-center gap-2 rounded-full bg-surface text-[15px] font-bold text-ink-2" onclick={() => (timing = editing)}>
					<Icon name="plus" size="17px" stroke={2.4} />Add time
				</button>
			{/if}
			{#if editingClimb}
				<button type="button" class="flex h-12 items-center justify-center gap-2 rounded-full bg-surface text-[15px] font-bold text-bad" onclick={() => remove(editingClimb!)}>
					<Icon name="trash-2" size="17px" stroke={2.4} />Delete climb
				</button>
			{/if}
		</div>
	</Sheet>

	<Sheet bind:open={changing} title="Climbing" eyebrow={step.name}>
		<div class="flex flex-col gap-3 px-1">
			<Segmented label="Discipline" items={Object.entries(disciplines).map(([d, label]) => ({ label, on: discipline === d, onclick: () => setDiscipline(d as Discipline) }))} />
			<Segmented label="Indoor or outdoor" items={Object.entries(settings).map(([v, label]) => ({ label, on: setting === v, onclick: () => setSetting(v as keyof typeof settings) }))} />
			{#if discipline !== 'boulder'}
				<Segmented
					label="Rope"
					items={(['lead', 'top_rope', 'auto_belay', 'follow'] as const).map((v) => ({
						label: ropes[v],
						on: v === 'auto_belay' ? autoBelay : rope === v,
						onclick: () => !(v === 'auto_belay' && autoBelay) && setRope(v)
					}))}
				/>
				{#if autoBelay}
					<Segmented
						label="Trailing rope"
						items={[
							{ label: 'Without rope', on: rope === 'auto_belay', onclick: () => setRope('auto_belay') },
							{ label: 'With rope', on: rope === 'auto_belay_rope', onclick: () => setRope('auto_belay_rope') }
						]}
					/>
				{/if}
			{:else if setting === 'indoor'}
				<div class="grid grid-cols-2 gap-2.5">
					<label class="flex flex-col gap-1.5 px-1 text-xs font-semibold text-ink-2">
						Board
						<Select bind:value={() => board, setBoard} label="Board" options={Object.entries(boards).map(([value, label]) => ({ value, label }))} />
					</label>
					{#if board !== 'none'}
						<label class="flex flex-col gap-1.5 px-1 text-xs font-semibold text-ink-2">
							Angle
							<Select
								bind:value={() => (angle === null ? '' : String(angle)), setAngle}
								label="Angle"
								options={[{ value: '', label: 'Not set' }, ...angles.map((a) => ({ value: String(a), label: `${a}°` }))]}
							/>
						</label>
					{/if}
				</div>
			{/if}
		</div>
	</Sheet>

	<Toast top bind:message={undoNote} action="Undo" onaction={undoSend} />

	{#snippet buttons()}
		<button type="button" class="run-btn bg-tint text-on-tint" onclick={done}>
			<span class="run-icon"><Icon name="check" size="16px" stroke={3} /></span>Done
		</button>
	{/snippet}
</RunPage>

<style>
	/* A short green wash on the climb just logged, so the list says it took it. */
	.climb-added {
		animation: climb-added 2.4s ease-out;
	}
	@keyframes climb-added {
		0%,
		35% {
			background: color-mix(in srgb, var(--rest-on-hero) 24%, transparent);
		}
		to {
			background: transparent;
		}
	}
</style>
