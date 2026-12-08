<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Bars from '$lib/Bars.svelte';
	import Button from '$lib/Button.svelte';
	import { shortDate } from '$lib/dates';
	import DateField from '$lib/DateField.svelte';
	import Dots from '$lib/Dots.svelte';
	import Empty from '$lib/Empty.svelte';
	import Icon from '$lib/Icon.svelte';
	import Page from '$lib/Page.svelte';
	import Pill from '$lib/Pill.svelte';
	import Info from '$lib/Info.svelte';
	import NavBar from '$lib/NavBar.svelte';
	import { boardsOpen, fewClimbs, filterGroups, filterName, filterQuery, type ClimbFilter, type FilterGroup, type Lift } from '$lib/progress';
	import { progressView } from '$lib/progressView';
	import Segmented from '$lib/Segmented.svelte';
	import Tabs from '$lib/Tabs.svelte';
	import TestsCard from '$lib/TestsCard.svelte';
	import TrendTile from '$lib/TrendTile.svelte';
	import Sheet from '$lib/Sheet.svelte';
	import { plural } from '$lib/text';
	import { MediaQuery } from 'svelte/reactivity';

	let { data } = $props();

	// A tap on any chart picks its week, or month, for every card. It lasts
	// while the range does.
	let chosen = $state<{ key: string; i: number } | null>(null);
	const v = $derived(progressView(data, page.url.searchParams, chosen));
	const { href, on } = $derived(v);
	const picked = $derived(v.picked);
	function choose(i: number | null) {
		if (i !== null && i >= v.passed) return;
		chosen = i === null || i === picked ? null : { key: v.span.key, i };
	}
	const charts = $derived({ ...v.charts, onpick: choose });
	// Pale green is routes across the Climbs cards: the chart, its key and Where.
	const boulderFill = 'bg-chart';
	const routeFill = 'bg-chart';

	// From lg the way back and the title sit in the column, as a page title.
	const wide = new MediaQuery('min-width: 64rem');

	const split1 = (a: { climbs?: number; tries?: number } | null, key: 'climbs' | 'tries') => (a?.[key] ?? '–').toString();
	const liftHref = (l: Lift) =>
		`/history/exercise/${l.exercise}?name=${encodeURIComponent(l.name)}&from=${encodeURIComponent(page.url.pathname + page.url.search)}`;

	let picking = $state(false);
	let from = $state('');
	let to = $state('');
	let allSessions = $state(false);

	function openPicker() {
		from = v.span.from;
		to = v.span.to < data.today ? v.span.to : data.today;
		picking = true;
	}

	function pick(key: string) {
		picking = false;
		choose(null);
		goto(href(v.view, key), { replaceState: true, noScroll: true });
	}

	let filtering = $state(false);
	let draft = $state<ClimbFilter>({ discipline: [], setting: [], board: [] });
	const groups = Object.keys(filterGroups) as FilterGroup[];

	function openFilter() {
		draft = structuredClone(v.filter);
		filtering = true;
	}

	function toggle(g: FilterGroup, val: string) {
		draft[g] = draft[g].includes(val) ? draft[g].filter((x) => x !== val) : [...draft[g], val];
	}

	// filterBy adds or takes away one pick in a group, or with no pick, clears it.
	function filterBy(g: FilterGroup, val: string) {
		draft = structuredClone(v.filter);
		if (val) toggle(g, val);
		else draft[g] = [];
		applyFilter(draft);
	}

	function applyFilter(f: ClimbFilter, unique = v.unique) {
		filtering = false;
		goto(href(v.view, v.span.key, { ...f, board: boardsOpen(f) ? f.board : [] }, unique), { replaceState: true, noScroll: true });
	}
</script>

<svelte:head><title>Progress</title></svelte:head>

{#snippet stat(label: string, value: string | number)}
	<div class="flex flex-col gap-0.5">
		<dt class="text-xs font-semibold text-ink-2">{label}</dt>
		<dd class="figure">{value}</dd>
	</div>
{/snippet}

{#snippet counting()}
	<Segmented
		label="Count"
		replace
		items={[
			{ label: 'Climbs', on: v.unique, href: href(v.view, v.span.key, v.filter, true) },
			{ label: 'Tries', on: !v.unique, href: href(v.view, v.span.key, v.filter, false) }
		]}
	/>
{/snippet}

{#snippet tile(label: string, main: string, boulders?: number | null, routes?: number | null, note = '')}
	<li class="flex min-w-0 flex-col gap-0.5 rounded-3xl bg-surface p-[18px] shadow-card">
		<span class="truncate text-xs font-semibold text-ink-2">{label}</span>
		<span class="figure">{main}</span>
		{#if note}<span class="text-xs font-semibold text-ink-2">{note}</span>{/if}
		<span class="text-xs font-semibold text-ink-2">Boulders {boulders ?? '–'} · Routes {routes ?? '–'}</span>
	</li>
{/snippet}

{#if wide.current}
	<Page narrow bottom={false} class="flex flex-col items-start gap-3.5 pt-1.5 pb-3">
		<Pill href={v.back.href} data-back class="gap-0.5">
			{#snippet icon()}<Icon name="chevron-left" size="1.25rem" stroke={2.4} />{/snippet}
			{v.back.label}
		</Pill>
		<h1 class="page-title px-1">Progress</h1>
	</Page>
{:else}
	<NavBar back={v.back} title="Progress" />
{/if}

<!-- The range is a pill: a tap opens its sheet. A picked week adds a chip beside it,
     with its own ×, so the range stays in reach. On a phone the climb filter is a pill
     beside it, and the dates go on a line below. -->
{#snippet rangeLine()}
	<div class="flex flex-wrap items-center gap-x-2.5 gap-y-2 lg:flex-nowrap lg:gap-x-4">
		<Pill class="min-w-0 gap-1" aria-haspopup="dialog" onclick={openPicker}>
			<span class="truncate">{v.range.name}</span><Icon name="chevron-down" size="1rem" stroke={2.6} />
		</Pill>
		{#if on('climbs', 'grade')}
			<Pill class="min-w-0 gap-1 lg:hidden" aria-haspopup="dialog" onclick={openFilter}>
				<span class="truncate">{filterName(v.filter)}</span><Icon name="chevron-down" size="1rem" stroke={2.6} />
			</Pill>
		{/if}
		{#if picked !== null}
			<span class="flex h-11 min-w-0 items-center gap-0.5 rounded-full pr-1.5 pl-4 segment-on">
				<span class="truncate text-[15px] font-bold" aria-live="polite">{v.charts.names[picked]}</span>
				<button
					type="button"
					class="relative flex size-8 shrink-0 items-center justify-center rounded-full before:absolute before:-inset-1.5 before:content-['']"
					aria-label="Show the whole range"
					onclick={() => choose(null)}><Icon name="x" size="1rem" stroke={2.6} /></button
				>
			</span>
		{/if}
		{#if v.range.dates}<p class="w-full min-w-0 truncate px-1 text-[15px] font-semibold text-ink-2 lg:w-auto">{v.range.dates}</p>{/if}
	</div>
{/snippet}

<!-- How the last 4 weeks went, whatever the range: a glance before the detail. -->
{#snippet lastWeeks()}
	{#if v.tiles.length}
		<section class="flex flex-col gap-1">
			<div class="relative flex items-center justify-between gap-3 px-1">
				<h2 class="text-xl font-bold tracking-tight">Last 4 weeks</h2>
				<Info text="Each figure is a weekly average over the last 4 weeks. Its change is against the 4 weeks before. The bars are the last 4 weeks; the dashed line is the 4 weeks before." />
			</div>
			<ul class="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3.5">
				{#each v.tiles as t (t.label)}<TrendTile label={t.label} t={t.t} unit={t.unit} href={wide.current ? undefined : href(t.view, v.span.key)} replace />{/each}
			</ul>
		</section>
	{/if}
{/snippet}

{#snippet heading(title: string, cls = '')}
	<h2 class="px-1 text-xl font-bold tracking-tight {cls}">{title}</h2>
{/snippet}

{#if v.fresh}
	<Page narrow class="pt-2">
		<div class="lg:max-w-md">
			<Empty title="No sessions yet" text="Finish one to see your hours, climbs and grades.">
				<Button href="/">Start a session</Button>
			</Empty>
		</div>
	</Page>
{:else}
	<!-- A phone shows one view at a time. A laptop shows them all, in two columns. -->
	<Page narrow class="flex flex-col gap-3.5 pt-2">
		{#if wide.current}{@render lastWeeks()}{/if}
		<!-- The view picks a question; it is navigation, so it is drawn as History's Tabs, above the quieter range and filter. -->
		<div class="lg:hidden">
			<Tabs
				label="What to show"
				bind:value={() => v.view, (view) => goto(href(view, v.span.key), { replaceState: true, noScroll: true, keepFocus: true })}
				options={[
					{ value: 'time', label: 'Time' },
					{ value: 'climbs', label: 'Climbs' },
					{ value: 'grade', label: 'Grades' },
					{ value: 'strength', label: 'Strength' }
				]}
			/>
		</div>
		<!-- On a phone the tiles sit under the strip, so the strip keeps its place on every view. -->
		{#if !wide.current && v.view === 'time'}{@render lastWeeks()}{/if}
		<!-- On a laptop the range sticks at the top. -->
		<div class="lg:sticky lg:top-0 lg:z-20 lg:-mb-2 lg:mt-1 lg:bg-ground lg:py-2">{@render rangeLine()}</div>

		<div class="flex-col gap-3.5 lg:mt-1 lg:flex {on('time') ? 'flex' : 'hidden'}">
			{@render heading('Time', 'max-lg:hidden')}
			<!-- By session goes under the chart, not beside it: its length follows the kinds of
			     session, so beside a chart it left a gap under one or the other. -->
			<div class="flex flex-col gap-3.5">
				<section class="flex flex-col gap-4 rounded-3xl bg-surface px-[18px] pt-4 pb-[18px] shadow-card">
					<div class="relative flex items-start justify-between gap-3">
						<dl class="grid flex-1 grid-cols-3 items-end gap-3 lg:max-w-xl">
							{@render stat('Hours', v.time.hours)}
							{@render stat(`Hours a ${v.per}`, v.time.hoursPer)}
							{@render stat('Sessions', v.time.sessions)}
						</dl>
						<Info text={v.perInfo} />
					</div>
					<Bars parts={[{ values: v.time.bars, cls: 'bg-chart' }]} format={(h) => `${Math.round(h * 10) / 10}h`} {...charts} />
				</section>
				<section class="flex flex-col gap-4 rounded-3xl bg-surface px-[18px] pt-4 pb-[18px] shadow-card">
					<div class="relative flex items-start justify-between gap-3">
						<dl class="grid flex-1 grid-cols-3 items-end gap-3 lg:max-w-xl">
							{@render stat('Longest rest', v.time.longestRest)}
							{@render stat(`Rest a ${v.per}`, v.time.restPer)}
						</dl>
						<Info text="The most days off in a row in a {v.per}. Counts from your first session. Days after today are not counted." />
					</div>
					<Bars parts={[{ values: v.time.restBars, cls: 'bg-chart' }]} format={(d) => `${d}d`} {...charts} />
				</section>
				{#each [{ title: 'How hard it felt', of: 10, r: v.time.effort.rpe, flag: v.time.effort.flag }, { title: 'Energy before', of: 5, r: v.time.effort.energy, flag: '' }] as e (e.title)}
					{#if e.r}
						<section class="flex flex-col gap-4 rounded-3xl bg-surface px-[18px] pt-4 pb-[18px] shadow-card">
							<div class="relative flex items-start justify-between gap-3">
								<dl>
									<dt class="text-xs font-semibold text-ink-2">{e.title}</dt>
									<dd class="figure">{e.r.figure ?? '–'}</dd>
									<dd class="text-xs font-semibold text-ink-2">out of {e.of}</dd>
								</dl>
								<Info text="The average of what you rated in each session's journal, out of {e.of}. A {v.per} with no ratings shows no dot." />
							</div>
							<Dots n={v.n} marks={e.r.marks} label={(x) => `${x}`} zero max={e.of} {...charts} />
							{#if e.flag}<p class="text-[15px] font-semibold">{e.flag}</p>{/if}
						</section>
					{/if}
				{/each}
				{#if v.time.bySession.length}
					<section class="rounded-3xl bg-surface px-[18px] pt-4 pb-2 shadow-card">
						<h3 class="mb-1 text-[15px] font-bold">By session</h3>
						<ul class="lg:grid lg:grid-cols-2 lg:gap-x-9">
							{#each allSessions ? v.time.bySession : v.time.bySession.slice(0, 6) as [key, s] (key)}
								<li class="flex items-center gap-3 py-3 list-row lg:[&:nth-child(2)]:shadow-none">
									<span class="min-w-0 flex-1 truncate text-[15px] font-semibold">{s.name}</span>
									<span class="text-xs font-semibold text-ink-2">{s.n}×</span>
									<span class="w-12 text-right digits text-[15px]">{Math.round(s.h * 10) / 10}h</span>
								</li>
							{/each}
						</ul>
						{#if v.time.bySession.length > 6}
							<button type="button" class="mt-1 mb-1 flex h-11 items-center text-[15px] font-bold text-ink" onclick={() => (allSessions = !allSessions)}>
								{allSessions ? 'Show fewer' : `Show all ${v.time.bySession.length}`}
							</button>
						{/if}
					</section>
				{/if}
			</div>
		</div>

		<div class="flex-col gap-3.5 lg:mt-3 lg:flex {on('climbs', 'grade') ? 'flex' : 'hidden'}">
			<div class="hidden items-center gap-5 px-1 lg:flex">
				<h2 class="text-xl font-bold tracking-tight">Climbs</h2>
				<div class="w-72 shrink-0">{@render counting()}</div>
			</div>
			<!-- A laptop has room to show the filter itself in place of its sheet. -->
			<!-- Its options name each group, so the groups need no labels. -->
			<div class="hidden flex-wrap items-center gap-x-5 gap-y-2.5 lg:flex">
				{#each groups as g (g)}
					{@const closed = g === 'board' && !boardsOpen(v.filter)}
					<div>
						<div class="flex gap-1 rounded-full bg-well p-1" role="group" aria-label={filterGroups[g].label}>
							{#each [['', 'All'], ...Object.entries(filterGroups[g].options)] as [val, label] (val)}
								{@const pressed = !closed && (val ? v.filter[g].includes(val) : !v.filter[g].length)}
								<button
									type="button"
									class="flex h-11 items-center rounded-full px-4 text-[15px] font-bold disabled:opacity-40 {pressed ? 'segment-on' : 'text-ink-2'}"
									aria-pressed={pressed}
									disabled={closed}
									onclick={() => filterBy(g, val)}
									>{label}</button
								>
							{/each}
						</div>
					</div>
				{/each}
			</div>
			{#if v.climbs.none}
				{#if v.climbs.filteredOut}
					<Empty title="No climbs match" text="Try a wider range or fewer filters." onclear={() => applyFilter({ discipline: [], setting: [], board: [] })} />
				{:else}
					<Empty title="No climbs" text="Log climbs in a session to see them here." />
				{/if}
			{:else}
				<!-- On a phone the count sits over the cards it changes, in reach. -->
				<div class="lg:hidden {on('climbs') ? '' : 'hidden'}">{@render counting()}</div>
				<!-- Climbs, then the rates, then where; a laptop sets the last two side by side. -->
				<div class="flex-col gap-3.5 lg:grid lg:grid-cols-6 {on('climbs') ? 'flex' : 'hidden'}">
					<section class="flex flex-col gap-4 rounded-3xl bg-surface px-[18px] pt-4 pb-[18px] shadow-card lg:col-span-6">
						<div class="relative flex items-start gap-3">
							<dl class="grid flex-1 grid-cols-3 items-end gap-3">
								{@render stat('Climbs', v.climbs.climbs)}
								{@render stat('Tries', v.climbs.tries)}
								{@render stat(`${v.unique ? 'Climbs' : 'Tries'} a ${v.per}`, v.climbs.perBucket)}
							</dl>
							<Info text="A climb is one boulder or route in a session. Each attempt on it is a try, sent or not: three tries on one boulder are one climb and three tries. The charts count what the switch above shows. {v.perInfo}" />
						</div>
						<!-- Boulders and routes each get a chart, on one scale, so each compares week to week. -->
						<!-- A laptop sets them side by side, so the card is as tall as the others. -->
						<div class="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-9">
							{#each v.climbs.split as k (k.label)}
								<div class="flex flex-col gap-1">
									<h4 class="text-[15px] font-semibold">{k.label}</h4>
									<Bars parts={[{ values: k.values, cls: 'bg-chart' }]} top={v.climbs.splitTop} height={84} {...charts} />
								</div>
							{/each}
						</div>
					</section>
					{#if v.zones.charts.length}
						<section class="flex flex-col gap-4 rounded-3xl bg-surface px-[18px] pt-4 pb-[18px] shadow-card lg:col-span-6">
							<div class="relative flex items-start justify-between gap-3">
								<h3 class="text-[15px] font-bold">{v.unique ? 'Climbs' : 'Tries'} by zone</h3>
								<Info text="Each bar is split by how near the {v.unique ? 'climbs' : 'tries'} were to your hardest send in the 8 weeks before that {v.per}: Limit is at or above that grade, Hard one grade below, Easy two or more below. Grey has nothing to measure against: no send in those 8 weeks, or no grade." />
							</div>
							<div class="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-ink-2">
								{#each [['bg-chart', 'Limit'], ['bg-chart/50', 'Hard'], ['bg-chart/20', 'Easy'], ['bg-ink-3/40', 'No zone']] as [cls, name] (name)}
									<span class="flex items-center gap-1.5"><span class="size-2.5 rounded-sm {cls}"></span>{name}</span>
								{/each}
							</div>
							<div class="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-9">
								{#each v.zones.charts as z (z.label)}
									<div class="flex flex-col gap-1">
										<h4 class="text-[15px] font-semibold">{z.label}</h4>
										<Bars
											parts={[
												{ values: z.plain, cls: 'bg-ink-3/40' },
												{ values: z.easy, cls: 'bg-chart/20' },
												{ values: z.hard, cls: 'bg-chart/50' },
												{ values: z.limit, cls: 'bg-chart' }
											]}
											top={v.zones.top}
											height={84}
											{...charts}
										/>
									</div>
								{/each}
							</div>
						</section>
					{/if}
					<!-- Send and flash rate answer one question, so they share a card and a scale. -->
					<section class="flex flex-col gap-4 rounded-3xl bg-surface px-[18px] pt-4 pb-[18px] shadow-card lg:col-span-3">
						<div class="relative flex items-start gap-3">
							<!-- Each label carries its line's colour, in place of a legend. -->
							<dl class="grid flex-1 grid-cols-3 items-end gap-3">
								<div class="flex flex-col gap-0.5">
									<dt class="flex items-center gap-1.5 text-xs font-semibold text-ink-2"><span class="w-3.5 border-t-2 border-chart"></span>Send rate</dt>
									<dd class="figure">{v.climbs.sendRate}</dd>
									<dd class="text-xs font-semibold text-ink-2">of {plural(v.climbs.gradedIn, 'climb')}</dd>
								</div>
								<div class="flex flex-col gap-0.5">
									<dt class="flex items-center gap-1.5 text-xs font-semibold text-ink-2"><span class="w-3.5 border-t-2 border-dashed border-chart"></span>Flash rate</dt>
									<dd class="figure">{v.climbs.flashRate}</dd>
									<dd class="text-xs font-semibold text-ink-2">of {plural(v.climbs.gradedIn, 'climb')}</dd>
								</div>
							</dl>
							<Info text="Of the graded climbs you tried, the share you sent (solid line) and the share you sent first try (dashed). Each climb counts once, however many tries it took. A rate near 100% means the climbs were easy." />
						</div>
						<Dots n={v.n} marks={v.climbs.sendMarks} also={v.climbs.flashMarks} label={(x) => `${x}%`} zero max={100} {...charts} />
					</section>
					<section class="rounded-3xl bg-surface px-[18px] pt-4 pb-3 shadow-card lg:col-span-3">
						<div class="relative mb-2 flex items-start justify-between gap-3">
							<h3 class="text-[15px] font-bold">Where you climbed</h3>
							<Info text="Climbs by where you did them, counted as the Climbs chart counts them." />
						</div>
						<ul class="flex flex-col gap-3">
							{#each v.climbs.mix as [where, n] (where)}
								<li class="flex flex-col gap-1.5">
									<span class="flex items-baseline justify-between gap-3 text-[15px] font-semibold">
										{where}
										<span class="digits">{n}</span>
									</span>
									<span class="h-2"
										><span class="block h-full rounded-full {where.endsWith('routes') ? routeFill : boulderFill}" style:width="{(n / v.climbs.mix[0][1]) * 100}%"></span></span
									>
								</li>
							{/each}
						</ul>
					</section>
					<div class="flex flex-col gap-2.5 lg:col-span-3">
						<div class="flex items-baseline gap-2 px-1">
							{@render heading('Per session')}
							<span class="text-xs font-semibold text-ink-2">{plural(v.climbs.sessionFig.sessions, 'climbing session')}</span>
						</div>
						<ul class="grid grid-cols-2 gap-2.5">
							{@render tile('Climbs a session', split1(v.climbs.sessionFig.all, 'climbs'), v.climbs.sessionFig.boulders?.climbs, v.climbs.sessionFig.routes?.climbs)}
							{@render tile('Tries a session', split1(v.climbs.sessionFig.all, 'tries'), v.climbs.sessionFig.boulders?.tries, v.climbs.sessionFig.routes?.tries)}
						</ul>
					</div>
					<div class="flex flex-col gap-2.5 lg:col-span-3">
						<div class="relative flex items-center justify-between gap-3">
							{@render heading('Per climb')}
							<Info text="Tries a climb is the tries over all climbs. Tries to a send counts tries up to the first send, over the climbs you sent." />
						</div>
						<ul class="grid grid-cols-2 gap-2.5">
							{@render tile('Tries a climb', v.climbs.perClimb.all ? `${v.climbs.perClimb.all.tries}` : '–', v.climbs.perClimb.boulders?.tries, v.climbs.perClimb.routes?.tries, v.climbs.perClimb.all ? `of ${plural(v.climbs.perClimb.all.climbs, 'climb')}` : '')}
							{@render tile('Tries to a send', v.climbs.perClimb.all?.toSend != null ? `${v.climbs.perClimb.all.toSend}` : '–', v.climbs.perClimb.boulders?.toSend, v.climbs.perClimb.routes?.toSend, v.climbs.perClimb.all ? `of ${plural(v.climbs.perClimb.all.sent, 'send')}` : '')}
						</ul>
					</div>
					{#if v.climbs.byTry}
						<section class="flex flex-col gap-3 rounded-3xl bg-surface px-[18px] pt-4 pb-[18px] shadow-card lg:col-span-6">
							<div class="relative flex items-start justify-between gap-3">
								<h3 class="text-[15px] font-bold">Sends by try</h3>
								<span class="text-xs font-semibold text-ink-2">of {plural(v.climbs.byTry.sent, 'send')}</span>
								<Info text="The try each climb was first sent on. A climb sent twice counts once, at its first send." />
							</div>
							<div class="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Sends by try">
								{#each v.climbs.byTry.shares as share, i (i)}
									{#if share}<span class="h-full {i ? 'bg-chart/50' : 'bg-chart'}" style:width="{share}%"></span>{/if}
								{/each}
							</div>
							<dl class="grid grid-cols-4 gap-3">
								{#each v.climbs.byTry.shares as share, i (i)}
									{#if share}
										<div class="flex flex-col gap-0.5">
											<dd class="figure">{share}%</dd>
											<dt class="text-xs font-semibold text-ink-2">{['1st try', '2nd', '3rd', '4th+'][i]}</dt>
										</div>
									{/if}
								{/each}
							</dl>
						</section>
					{/if}
				</div>
				<div class="flex-col gap-3.5 lg:mt-3 lg:flex {on('grade') ? 'flex' : 'hidden'}">
					<div class="flex items-baseline gap-3 max-lg:hidden">
						{@render heading('Grades')}
						{#if filterQuery(v.filter)}<span class="text-[15px] font-semibold text-ink-2">{filterName(v.filter)}</span>{/if}
					</div>
					<div class="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-3.5">
						{#each v.disciplines as d (d.label)}
							<!-- The hardest send over time and the climbs at each grade answer
							     different questions, so each has its own card, under the discipline's
							     name. On a laptop the columns match, so the last cards end level. -->
							<div class="flex flex-col gap-2.5">
								<h3 class="px-1 text-[15px] font-bold">{d.label}</h3>
								<section class="flex flex-col gap-3 rounded-3xl bg-surface px-[18px] pt-4 pb-[18px] shadow-card">
									<div class="relative flex items-start justify-between gap-3">
										<div>
											<h4 class="text-xs font-semibold text-ink-2">Hardest send{#if v.when}{' · '}<span class="text-ink">{v.when}</span>{/if}</h4>
											<p class="figure">{d.top}</p>
										</div>
										<Info text="The hardest send each week." />
									</div>
									<Dots n={v.n} marks={d.marks} label={(g) => d.scale.grades[g]} steps limit={d.scale.grades.length - 1} {...charts} />
								</section>
								<section class="flex flex-1 flex-col gap-3 rounded-3xl bg-surface px-[18px] pt-4 pb-[18px] shadow-card">
									<div class="relative flex items-start justify-between gap-3">
										<div>
											<h4 class="text-xs font-semibold text-ink-2">Sent of tried{#if v.when}{' · '}<span class="text-ink">{v.when}</span>{/if}</h4>
											<p class="text-[15px] font-semibold">
												{#if d.limit}Sends fall under half at <span class="font-bold">{d.limit}</span>.{:else}Sends stay at half or more.{/if}
											</p>
										</div>
										<Info text="Each climb counts once, at its grade. A grade with under {fewClimbs} climbs is too few to judge, so it is faded and never sets your limit." />
									</div>
									<ul>
										{#each d.rows as r, i (r.grade)}
											<li class="flex flex-col gap-1 py-2.5 {i ? 'border-t border-line' : ''}">
												<div class="flex items-center gap-3">
													<span class="w-12 shrink-0 digits text-[15px] font-bold">{r.grade}</span>
													<span class="flex h-3 min-w-0 flex-1">
														<span class="h-full overflow-hidden rounded-full bg-well" style:width="{(r.tried / d.most) * 100}%">
															<span class="block h-full rounded-full bg-chart" style:width="{(r.sent / r.tried) * 100}%"></span>
														</span>
													</span>
													<span class="digits text-[15px] font-semibold {r.few ? 'text-ink-2' : ''}">{r.sent}/{r.tried}</span>
												</div>
												<p class="pl-[60px] text-xs font-semibold {r.few ? 'text-ink-2' : ''}">
													{r.rate}% sent{r.toSend !== null ? ` · ${r.toSend} ${r.toSend === 1 ? 'try' : 'tries'} to a send` : ''}{r.few ? ' · few climbs' : r.sent * 2 < r.tried ? ' · under half' : ''}
												</p>
											</li>
										{/each}
									</ul>
									{#if d.elsewhere}
										<p class="text-xs font-semibold text-ink-2">
											{d.elsewhere}
											{d.elsewhere === 1 ? 'climb' : 'climbs'} graded in another system not shown.
										</p>
									{/if}
								</section>
							</div>
						{:else}
							<Empty title="No graded climbs" text="Grade your climbs as you log them to see them here." />
						{/each}
					</div>
				</div>
			{/if}
		</div>

		<div class="flex-col gap-3.5 lg:mt-3 lg:flex {on('strength') ? 'flex' : 'hidden'}">
			{@render heading('Strength', 'max-lg:hidden')}
			<TestsCard />
			{#if v.tension}
				<section class="flex flex-col gap-3 rounded-3xl bg-surface px-[18px] pt-4 pb-[18px] shadow-card">
					<div class="relative flex items-start gap-3">
						<dl class="flex-1">{@render stat('Time under tension', `${v.tension.total} min`)}</dl>
						<Info text="The seconds you hung in each {v.per}, summed over every hang exercise. A hang cut short counts what it held. Warm-ups and tests are left out." />
					</div>
					<Bars parts={[{ values: v.tension.minutes, cls: 'bg-chart' }]} format={(m) => `${m}m`} height={84} {...charts} />
				</section>
			{/if}
			{#if v.strength.length}
				<section class="rounded-3xl bg-surface px-[18px] pt-4 pb-2 shadow-card [--flush:-0.625rem]">
				<div class="relative flex items-start justify-between gap-3">
					<h3 class="text-[15px] font-bold">Best set a session</h3>
					<Info
						text="Each exercise in its own unit: its best set in a session, by added weight, else time under load, else reps. The figure is the latest session's; the change is from the range's first session to its latest."
					/>
				</div>
				<!-- Columns, not a grid, so a row without a line leaves no hole beside one with it.
				     Every row has its line on top, as a column cannot tell its first row. -->
				<ul class="lg:columns-2 lg:gap-x-9 lg:[&>li:first-child]:shadow-[inset_0_1px_0_var(--line)]">
					{#each v.strength as f (f.lift.exercise)}
						{@const l = f.lift}
						{@const marks = l.trend.map((v, i) => ({ i, v, best: true }))}
						<li class="list-row flush break-inside-avoid">
							<a href={liftHref(l)} class="flex flex-col gap-2.5 py-3.5">
								<span class="flex items-start gap-3">
									<span class="min-w-0 flex-1">
										<span class="block text-[15px] font-bold text-balance">{l.name}</span>
										<span class="mt-0.5 block text-xs font-semibold text-ink-2">{plural(l.sessions, 'session')}</span>
									</span>
									<span class="flex shrink-0 flex-col items-end">
										<span class="digits text-xl leading-tight">{f.main}<span class="ml-0.5 text-xs font-semibold text-ink-2">{f.small}</span></span>
										{#if f.note}<span class="mt-0.5 text-xs font-semibold text-ink-2">{f.note}</span>{/if}
									</span>
									<span class="self-center text-ink-3"><Icon name="chevron-right" size="16px" stroke={2.4} /></span>
								</span>
								{#if l.sessions > 1}
									<!-- Each lift's sessions from edge to edge, so every line starts and ends alike. -->
									<!-- Sides that differ are two lines: Left, then Right dashed. -->
									{@const left = l.sides ? l.sides.left.map((v, i) => ({ i, v, best: true })) : marks}
									{@const right = l.sides ? l.sides.right.map((v, i) => ({ i, v, best: true })) : []}
									<span class="block px-1.5"><Dots n={marks.length} marks={left} also={right} label={(x) => `${x}`} zero={marks.some((m) => m.v < 0)} height={30} small spread /></span>
									{#if l.sides}
										<span class="flex gap-4 text-xs font-semibold text-ink-2">
											<span class="flex items-center gap-1.5"><span class="w-3.5 border-t-2 border-chart"></span>Left</span>
											<span class="flex items-center gap-1.5"><span class="w-3.5 border-t-2 border-dashed border-chart"></span>Right</span>
										</span>
									{/if}
								{/if}
							</a>
						</li>
					{/each}
				</ul>
				</section>
			{:else}
				<Empty title="No sets" text="Log sets of a strength exercise in a session to see them here." />
			{/if}
		</div>
	</Page>
{/if}

<Sheet bind:open={picking} title="Range">
	<div class="flex flex-col gap-3.5">
		<div class="grid grid-cols-3 gap-1 rounded-3xl bg-well p-1">
			{#each v.range.quick as q (q.label)}
				<button
					type="button"
					class="flex h-11 items-center justify-center rounded-full text-[15px] font-bold {v.span.key === q.key
						? 'segment-on'
						: 'text-ink-2'}"
					aria-pressed={v.span.key === q.key}
					onclick={() => pick(q.key)}>{q.label}</button
				>
			{/each}
		</div>
		{#if v.range.cycles.length}
			<h2 class="mt-1 px-1 text-[15px] font-bold">Cycles</h2>
			<ul class="rounded-3xl bg-surface px-[18px] py-2 shadow-card [--flush:-0.625rem]">
				{#each v.range.cycles as c (c.id)}
					{@const chosenCycle = v.span.key === `cycle:${c.id}`}
					<li class="list-row flush">
						<button type="button" class="flex min-h-[52px] w-full items-center gap-3 py-2 text-left" aria-pressed={chosenCycle} onclick={() => pick(`cycle:${c.id}`)}>
							<span class="min-w-0 flex-1 truncate text-[15px] font-bold">{c.name}</span>
							<span class="text-xs font-semibold text-ink-2">{shortDate(c.starts)} – {shortDate(c.ends)}</span>
							<span class="w-5 shrink-0 text-ink">{#if chosenCycle}<Icon name="check" size="1.25rem" stroke={2.6} />{/if}</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
		<h2 class="mt-1 px-1 text-[15px] font-bold">Dates</h2>
		<div class="flex flex-col gap-3.5 rounded-3xl bg-surface p-[18px] shadow-card">
			<div class="grid grid-cols-2 gap-3">
				<label class="flex flex-col gap-1.5 text-xs font-semibold text-ink-2">
					From
					<DateField bind:value={from} label="From" min={data.first} max={data.today} />
				</label>
				<label class="flex flex-col gap-1.5 text-xs font-semibold text-ink-2">
					To
					<DateField bind:value={to} label="To" min={from} max={data.today} />
				</label>
			</div>
			<Button onclick={() => pick(`${from}:${to}`)} disabled={!from || !to || to < from || from > data.today}>Show</Button>
		</div>
	</div>
</Sheet>

<Sheet bind:open={filtering} title="Climbs to show">
	<!-- Each group's chips name it, so the groups need no labels; a gap sets them apart. -->
	<div class="flex flex-col gap-6">
		{#each groups as g (g)}
			{@const closed = g === 'board' && !boardsOpen(draft)}
			<div class="flex flex-wrap gap-1.5" role="group" aria-label={filterGroups[g].label}>
				{#each Object.entries(filterGroups[g].options) as [v, label] (v)}
					{@const on = !closed && draft[g].includes(v)}
					<Pill variant={on ? 'ink' : 'surface'} aria-pressed={on} disabled={closed} onclick={() => toggle(g, v)}>{label}</Pill>
				{/each}
			</div>
		{/each}
	</div>
	{#snippet footer()}
		<div class="grid grid-cols-[1fr_2fr] items-center gap-2">
			<Button variant="secondary" onclick={() => applyFilter({ discipline: [], setting: [], board: [] })}>All climbs</Button>
			<Button onclick={() => applyFilter(draft)}>Apply</Button>
		</div>
	{/snippet}
</Sheet>
