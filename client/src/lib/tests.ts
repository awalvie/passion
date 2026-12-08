import { daysBetween } from './dates';
import type { TestMetric } from './exercise';
import type { LoggedSet, RunSummary } from './run';

export type TestSet = LoggedSet & {
	run: string;
	local_date: string;
	name: string;
	kind: string;
	test: TestMetric | null;
	planned_seconds: number | null;
	planned_reps: number | null;
	bodyweight_kg: number | null;
	bodyweight_date: string | null;
};

// total and pct need a body weight.
export type SideResult = {
	reps: number | null;
	added: number | null;
	total: number | null;
	pct: number | null;
};

export type TestResult = {
	run: string;
	date: string;
	bodyweight: number | null;
	// May be an earlier session's.
	weightDate: string | null;
	// The left, or the only, side.
	a: SideResult;
	b: SideResult | null;
};

export type Unit = 'pct' | 'kg' | 'reps';

export type TestRow = {
	exercise: string;
	name: string;
	metric: TestMetric;
	kind: string;
	sided: boolean;
	unit: Unit;
	results: TestResult[];
};

const held = (s: TestSet): number[] => (s.rep_seconds?.length ? s.rep_seconds : s.seconds != null ? [s.seconds] : []);

// A load test needs every planned hang held for its full time and every planned
// rep done, so a hang let go at 4 s of 7 is not the result.
export function valid(s: TestSet): boolean {
	const hangs = held(s);
	if (s.test === 'reps') return (s.reps ?? 0) > 0;
	if (hangs.length) {
		const need = s.planned_seconds ?? 1;
		return hangs.length >= (s.planned_reps ?? 1) && hangs.every((n) => n >= need);
	}
	if (s.planned_seconds) return false;
	return (s.reps ?? 0) >= Math.max(1, s.planned_reps ?? 1);
}

const side = (sets: TestSet[], metric: TestMetric, bodyweight: number | null): SideResult | null => {
	const good = sets.filter(valid);
	if (!good.length) return null;
	if (metric === 'reps')
		return {
			reps: Math.max(...good.map((s) => s.reps ?? 0)),
			added: null,
			total: null,
			pct: null
		};
	const added = Math.max(...good.map((s) => s.weight_kg ?? 0));
	const total = bodyweight === null ? null : Math.round((bodyweight + added) * 100) / 100;
	return {
		reps: null,
		added,
		total,
		pct: total === null ? null : Math.round((total / bodyweight!) * 1000) / 10
	};
};

// The sets of a sided step are one row a side, left first.
export function testRows(sets: TestSet[], sided: (exercise: string) => boolean): TestRow[] {
	const byExercise = new Map<string, TestSet[]>();
	for (const s of sets) if (s.test) byExercise.set(s.exercise, [...(byExercise.get(s.exercise) ?? []), s]);

	const rows: TestRow[] = [];
	for (const [exercise, list] of byExercise) {
		const metric = list[0].test!;
		const two = sided(exercise);
		const byRun = new Map<string, TestSet[]>();
		for (const s of list) byRun.set(s.run, [...(byRun.get(s.run) ?? []), s]);

		const results: TestResult[] = [];
		for (const [run, mine] of byRun) {
			const steps = Map.groupBy(mine, (s) => s.step);
			const left: TestSet[] = [];
			const right: TestSet[] = [];
			for (const rows of steps.values()) {
				rows.sort((x, y) => x.number - y.number).forEach((s, i) => (two && i % 2 ? right : left).push(s));
			}
			const bodyweight = mine[0].bodyweight_kg;
			const a = side(left, metric, bodyweight);
			if (!a) continue;
			results.push({
				run,
				date: mine[0].local_date,
				bodyweight,
				weightDate: mine[0].bodyweight_date,
				a,
				b: two ? side(right, metric, bodyweight) : null
			});
		}
		if (!results.length) continue;

		const last = results.at(-1)!;
		const unit: Unit = metric === 'reps' ? 'reps' : last.a.pct !== null ? 'pct' : 'kg';
		rows.push({
			exercise,
			name: list.at(-1)!.name,
			kind: list[0].kind,
			metric,
			sided: two,
			unit,
			results
		});
	}
	return rows.sort((a, b) => a.name.localeCompare(b.name));
}

export function value(side: SideResult | null, unit: Unit): number | null {
	if (!side) return null;
	return unit === 'reps' ? side.reps : unit === 'pct' ? side.pct : side.added;
}

export const weeksSince = (date: string, today: string) => Math.floor(daysBetween(date, today) / 7);

export const stale = (date: string, today: string) => weeksSince(date, today) >= 4;

// runs is newest first.
export function lastBodyweight(runs: Pick<RunSummary, 'finished_at' | 'bodyweight_kg'>[]): number | null {
	return runs.find((r) => r.finished_at !== null && r.bodyweight_kg != null)?.bodyweight_kg ?? null;
}

export function resultText(a: SideResult, b: SideResult | null): string {
	if (a.pct === null) return '';
	const pct = (r: SideResult | null) => (r?.pct == null ? '–' : `${r.pct}%`);
	return b ? `L ${pct(a)} / R ${pct(b)} of body weight` : `${pct(a)} of body weight`;
}

export type Max = { total: number; bodyweight: number };

// maxFor is the newest timed load test result with the step's arms, as the
// total load and the weight it was read against. A sided step needs both
// sides. A result with no body weight gives no total.
export type MaxResult = { state: 'none' } | { state: 'noweight' } | { state: 'ok'; a: Max; b: Max | null };

export function maxFor(sets: TestSet[], sided: (exercise: string) => boolean, twoSided: boolean): MaxResult {
	const results = testRows(sets, sided)
		.filter((r) => r.metric === 'load' && r.kind === 'timed_reps' && r.sided === twoSided)
		.flatMap((r) => r.results)
		.filter((r) => !twoSided || r.b !== null);
	if (!results.length) return { state: 'none' };
	const latest = results
		.filter((r) => r.a.total !== null && (!twoSided || r.b!.total !== null))
		.sort((x, y) => x.date.localeCompare(y.date))
		.at(-1);
	if (!latest) return { state: 'noweight' };
	const max = (s: SideResult): Max => ({ total: s.total!, bodyweight: latest.bodyweight! });
	return { state: 'ok', a: max(latest.a), b: latest.b ? max(latest.b) : null };
}

export type SideTarget = { total: number; added: number };

// A sided target has a b only when the sides differ.
export type Target = { pct: number; sided: boolean; a: SideTarget; b: SideTarget | null };

const half = (n: number) => (Math.sign(n) * Math.round(Math.abs(n) * 2)) / 2;

// targetLoad is pct of the max's total load, to the half kilo, and what to add
// to the body to reach it. This run's body weight beats the test's.
export function targetLoad(max: Extract<MaxResult, { state: 'ok' }>, pct: number, bodyweight: number | null): Target {
	const side = (m: Max): SideTarget => {
		const body = bodyweight ?? m.bodyweight;
		const added = half((m.total * pct) / 100 - body);
		return { total: body + added, added };
	};
	const a = side(max.a);
	const b = max.b ? side(max.b) : null;
	return { pct, sided: b !== null, a, b: b && (b.added !== a.added || b.total !== a.total) ? b : null };
}

const kgs = (n: number) => `${n} kg`;

const change = (n: number) => (n > 0 ? `${kgs(n)} added` : n < 0 ? `${kgs(-n)} taken off` : 'no added load');

export function targetText(t: Target): string {
	const name = t.sided ? 'one-arm max' : 'max hang';
	const head = `${t.pct}% of your ${name}: `;
	if (!t.b) return `${head}${kgs(t.a.total)} total load, ${change(t.a.added)}`;
	const { a, b } = t;
	if (Math.sign(a.added) === Math.sign(b.added) && a.added !== 0)
		return `${head}L ${kgs(Math.abs(a.added))} / R ${kgs(Math.abs(b.added))} ${a.added > 0 ? 'added' : 'taken off'}`;
	return `${head}L ${change(a.added)} / R ${change(b.added)}`;
}

export const noMaxText = (twoSided: boolean) => `No ${twoSided ? 'one-arm max' : 'max hang'} test yet. Load by feel.`;

export const noBodyweightText = 'Add your body weight to this session to see a target.';
