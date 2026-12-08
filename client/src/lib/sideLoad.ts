type Row = { weight_kg: number | null };

export type SideLoad = { weight: number | null; right?: number | null };

// A per-side set logs a Left row then a Right row, so a pair starts at an
// even row.
export function lastPair(rows: Row[] | undefined): [number | null, number | null] | null {
	const n = Math.floor((rows?.length ?? 0) / 2) * 2;
	return n ? [rows![n - 2].weight_kg, rows![n - 1].weight_kg] : null;
}

// startLoad is the load a step starts with: what this run logged, then the
// target, then last time. A load kept by a running timer or set by hand comes
// before all of these, in the player.
export function startLoad(sided: boolean, logged: Row[], last: Row[] | undefined, target?: SideLoad | null): SideLoad {
	if (!sided) return { weight: logged.at(-1)?.weight_kg ?? target?.weight ?? null };
	const pair = lastPair(logged);
	if (pair) return pair[0] !== pair[1] ? { weight: pair[0], right: pair[1] } : { weight: pair[0] };
	if (target) return target;
	const before = lastPair(last);
	if (!before) return { weight: null };
	return before[0] !== before[1] ? { weight: before[0], right: before[1] } : { weight: before[0] };
}

// Blocks run Left first, so Right ones are odd.
export const loadOf = (load: SideLoad, block: number) => (load.right !== undefined && block % 2 === 1 ? load.right : load.weight);

const kg = (n: number | null) => (n ? `${n > 0 ? '+' : ''}${n}` : '0');

export function loadLabel(load: SideLoad): string {
	if (load.right !== undefined) return `L ${kg(load.weight)} / R ${kg(load.right)} kg`;
	return load.weight ? `${kg(load.weight)} kg` : 'Add weight';
}
