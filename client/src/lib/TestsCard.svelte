<script lang="ts">
	import { request } from './api';
	import { shortDate } from './dates';
	import Dots from './Dots.svelte';
	import { loadExercises, sideCount } from './exercise';
	import Icon from './Icon.svelte';
	import Info from './Info.svelte';
	import { loadToday } from './plan';
	import { stale, testRows, value, weeksSince, type SideResult, type TestRow, type TestSet, type Unit } from './tests';

	let { href = (id: string) => `/history/exercise/${id}` }: { href?: (id: string) => string } = $props();

	let rows = $state<TestRow[]>([]);
	let today = $state('');

	$effect(() => {
		(async () => {
			const day = await loadToday();
			const [{ sets }, exercises] = await Promise.all([
				request<{ sets: TestSet[] }>('GET', `/api/v1/sets?from=2000-01-01&to=${day}&test=true`),
				loadExercises()
			]);
			const sided = new Set(exercises.filter((e) => sideCount(e) === 2).map((e) => e.id));
			today = day;
			rows = testRows(sets, (id) => sided.has(id));
		})().catch(() => {});
	});

	const num = (v: number) => `${Math.round(v * 10) / 10}`;
	const text = (s: SideResult | null, unit: Unit) => {
		const v = value(s, unit);
		return v === null ? '–' : unit === 'pct' ? `${num(v)}%` : unit === 'kg' ? `${v > 0 ? '+' : ''}${num(v)}` : num(v);
	};
	const small = (s: SideResult | null, unit: Unit) => (unit === 'pct' && s?.total != null ? `${num(s.total)} kg` : unit === 'kg' ? 'kg added' : unit === 'reps' ? 'reps' : '');
	const change = (row: TestRow) => {
		const [prev, last] = row.results.slice(-2);
		const a = value(prev?.a, row.unit);
		const b = value(last?.a, row.unit);
		if (!last || last === prev || a === null || b === null || a === b) return '';
		return `${b > a ? '+' : '−'}${num(Math.abs(b - a))}${row.unit === 'pct' ? '%' : row.unit === 'kg' ? ' kg' : ''}`;
	};
	const when = (date: string) => {
		const w = weeksSince(date, today);
		return w < 1 ? 'Tested this week' : `Tested ${w} ${w === 1 ? 'week' : 'weeks'} ago`;
	};
	const marks = (row: TestRow, pick: 'a' | 'b') =>
		row.results.flatMap((r, i) => {
			const v = value(r[pick], row.unit);
			return v === null ? [] : [{ i, v }];
		});
	const label = (row: TestRow) => (v: number) => (row.unit === 'pct' ? `${num(v)}%` : row.unit === 'kg' ? `${num(v)} kg` : num(v));
	const weight = $derived(rows.flatMap((r) => (r.metric === 'load' ? r.results.slice(-1) : [])).find((r) => r.bodyweight !== null));
</script>

{#if rows.length}
	<section class="flex flex-col gap-2">
		<div class="relative flex items-center justify-between px-1">
			<h2 class="text-[15px] font-bold">Tests</h2>
			<Info
				text="A load test is the heaviest set you held for its full time. It shows as a share of your body weight: body weight plus added load, over body weight. The kg below is that total. Body weight is the one typed in that session, else the last one typed before it{weight?.weightDate ? ` (${shortDate(weight.weightDate)} for the latest)` : ''}. A reps test is the most reps in one set."
			/>
		</div>
		<div class="rounded-3xl bg-surface px-[18px] py-1 shadow-card-sm">
			<ul>
				{#each rows as row (row.exercise)}
					{@const last = row.results.at(-1)!}
					<li class="list-row">
						<a href={href(row.exercise)} class="flex items-start gap-3.5 py-3">
							<span class="min-w-0 flex-1">
								<span class="block truncate text-[15px] font-bold">{row.name}</span>
								<span class="mt-0.5 block text-xs font-semibold {stale(last.date, today) ? 'text-ink' : 'text-ink-2'}">{when(last.date)}</span>
							</span>
							<span class="shrink-0 text-right">
								{#if row.sided}
									<span class="block digits text-xl leading-tight">L {text(last.a, row.unit)} / R {text(last.b, row.unit)}</span>
									<span class="block text-xs font-semibold text-ink-2">{row.unit === 'pct' ? `${last.a.total ?? '–'} / ${last.b?.total ?? '–'} kg` : small(last.a, row.unit)}</span>
								{:else}
									<span class="block digits text-xl leading-tight">{text(last.a, row.unit)}</span>
									<span class="block text-xs font-semibold text-ink-2">{[small(last.a, row.unit), change(row)].filter(Boolean).join(' · ')}</span>
								{/if}
							</span>
							<span class="self-center text-ink-3"><Icon name="chevron-right" size="16px" stroke={2.6} /></span>
						</a>
						{#if row.results.length > 1}
							<div class="pb-3">
								<Dots
									n={row.results.length}
									marks={marks(row, 'a')}
									also={row.sided ? marks(row, 'b') : []}
									label={label(row)}
									spread
									height={90}
									ticks={row.results.map((r, i) => (i === 0 || i === row.results.length - 1 ? shortDate(r.date) : ''))}
								/>
							</div>
						{:else}
							<p class="-mt-1 pb-3 text-xs font-semibold text-ink-2">First test</p>
						{/if}
					</li>
				{/each}
			</ul>
		</div>
	</section>
{/if}
