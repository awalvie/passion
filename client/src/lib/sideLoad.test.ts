import { expect, test } from 'vitest';
import { lastPair, loadLabel, loadOf, startLoad } from './sideLoad';

const rows = (...w: (number | null)[]) => w.map((weight_kg) => ({ weight_kg }));

test('lastPair is the last whole Left and Right pair', () => {
	expect(lastPair(rows(5, 7.5, 10, 12))).toEqual([10, 12]);
	expect(lastPair(rows(5, 7.5, 10))).toEqual([5, 7.5]);
	expect(lastPair(rows(5))).toBeNull();
	expect(lastPair(undefined)).toBeNull();
});

test('startLoad splits when last time differed, prefilled per side', () => {
	expect(startLoad(true, [], rows(5, 7.5))).toEqual({ weight: 5, right: 7.5 });
	expect(startLoad(true, [], rows(5, 5))).toEqual({ weight: 5 });
	expect(startLoad(true, [], rows())).toEqual({ weight: null });
});

test('startLoad prefers this run over last time', () => {
	expect(startLoad(true, rows(2, 2), rows(5, 7.5))).toEqual({ weight: 2 });
});

test('startLoad on a step with no sides takes the last row', () => {
	expect(startLoad(false, rows(4, 6), rows(5, 7.5))).toEqual({ weight: 6 });
	expect(startLoad(false, [], rows(5, 7.5))).toEqual({ weight: null });
});

test('loadOf gives Right blocks their own weight', () => {
	expect(loadOf({ weight: 5, right: 7.5 }, 0)).toBe(5);
	expect(loadOf({ weight: 5, right: 7.5 }, 1)).toBe(7.5);
	expect(loadOf({ weight: 5, right: 7.5 }, 3)).toBe(7.5);
	expect(loadOf({ weight: 5 }, 1)).toBe(5);
});

test('loadLabel', () => {
	expect(loadLabel({ weight: 5, right: 7.5 })).toBe('L +5 / R +7.5 kg');
	expect(loadLabel({ weight: null })).toBe('Add weight');
	expect(loadLabel({ weight: -10 })).toBe('-10 kg');
});

test('startLoad takes the target before last time, and this run before the target', () => {
	expect(startLoad(false, [], undefined, { weight: 4 })).toEqual({ weight: 4 });
	expect(startLoad(false, rows(6), undefined, { weight: 4 })).toEqual({ weight: 6 });
	expect(startLoad(true, [], rows(5, 7.5), { weight: -6, right: -3.5 })).toEqual({ weight: -6, right: -3.5 });
	expect(startLoad(true, [], rows(5, 7.5), { weight: 4 })).toEqual({ weight: 4 });
	expect(startLoad(true, rows(2, 3), rows(5, 7.5), { weight: 4 })).toEqual({ weight: 2, right: 3 });
	expect(startLoad(true, [], rows(5, 7.5), null)).toEqual({ weight: 5, right: 7.5 });
});
