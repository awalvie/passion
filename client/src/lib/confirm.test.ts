import { beforeEach, expect, test } from 'vitest';
import { answer, askSheet, asking, confirmSheet } from './confirm.svelte';

beforeEach(() => answer('cancel'));

test('confirmSheet opens a sheet and resolves true on ok', async () => {
	const p = confirmSheet({ title: 'Discard?', ok: 'Discard', danger: true });
	expect(asking.current?.title).toBe('Discard?');
	answer('ok');
	expect(await p).toBe(true);
	expect(asking.current).toBeNull();
});

test('confirmSheet resolves false on cancel', async () => {
	const p = confirmSheet({ title: 'x', ok: 'Yes' });
	answer('cancel');
	expect(await p).toBe(false);
});

test('askSheet tells the alternative apart', async () => {
	const p = askSheet({ title: 'x', ok: 'Retry', alt: 'Discard and finish' });
	answer('alt');
	expect(await p).toBe('alt');
});

test('a second ask cancels the first', async () => {
	const first = confirmSheet({ title: 'a', ok: 'Yes' });
	const second = confirmSheet({ title: 'b', ok: 'Yes' });
	expect(await first).toBe(false);
	answer('ok');
	expect(await second).toBe(true);
});

test('answer with nothing open does nothing', () => {
	expect(() => answer('ok')).not.toThrow();
});
