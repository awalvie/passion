import { beforeEach, expect, test, vi } from 'vitest';

type Leaving = { type: string; cancel: () => void };
let before: (n: Leaving) => void = () => {};
let after: () => void = () => {};

vi.mock('$app/navigation', () => ({
	beforeNavigate: (fn: (n: Leaving) => void) => {
		before = fn;
	},
	afterNavigate: (fn: () => void) => {
		after = fn;
	},
	goto: (url: URL) => go(url)
}));

const go = vi.hoisted(() => vi.fn());
const ask = vi.hoisted(() => vi.fn());
vi.mock('./confirm.svelte', () => ({ confirmSheet: ask }));

import { guardUnsaved } from './unsaved';

const leave = (type: string, delta?: number) => ({ type, delta, cancel: vi.fn(), to: { url: new URL('http://x/next') } });
const confirmWith = (answer: boolean) => ask.mockResolvedValue(answer);
const settle = () => new Promise((r) => setTimeout(r));

beforeEach(() => {
	vi.clearAllMocks();
	before = () => {};
	after = () => {};
});

test('guardUnsaved lets a page with nothing changed go without asking', () => {
	confirmWith(false);
	guardUnsaved(() => false);
	for (const type of ['link', 'goto', 'popstate', 'leave']) {
		const n = leave(type);
		before(n);
		expect(n.cancel, type).not.toHaveBeenCalled();
	}
	expect(ask).not.toHaveBeenCalled();
});

test('guardUnsaved holds an in-app move to ask, and stays when the answer is no', async () => {
	confirmWith(false);
	guardUnsaved(() => true);
	for (const type of ['link', 'goto', 'popstate']) {
		const n = leave(type);
		before(n);
		expect(n.cancel, type).toHaveBeenCalledOnce();
	}
	await settle();
	expect(ask).toHaveBeenCalledTimes(3);
	expect(go).not.toHaveBeenCalled();
});

test('guardUnsaved goes on to the same place once the answer is yes, without asking again', async () => {
	confirmWith(true);
	guardUnsaved(() => true);
	const n = leave('link');
	before(n);
	await settle();
	expect(go).toHaveBeenCalledWith(n.to.url);
	before(leave('link'));
	expect(ask).toHaveBeenCalledOnce();

	after();
	before(leave('link'));
	expect(ask).toHaveBeenCalledTimes(2);
});

test('guardUnsaved sends a popstate on as a history step, not a new entry', async () => {
	confirmWith(true);
	const go_ = vi.fn();
	vi.stubGlobal('history', { go: go_ });
	guardUnsaved(() => true);
	before(leave('popstate', -1));
	await settle();
	expect(go_).toHaveBeenCalledWith(-1);
	expect(go).not.toHaveBeenCalled();
	before(leave('popstate', -1));
	expect(ask).toHaveBeenCalledOnce();
});

// A reload or a closed tab cannot show our own prompt, so cancel hands it to
// the browser's.
test('guardUnsaved leaves a reload or a closed tab to the browser prompt', () => {
	confirmWith(true);
	guardUnsaved(() => true);
	const n = leave('leave');
	before(n);
	expect(n.cancel).toHaveBeenCalledOnce();
	expect(ask).not.toHaveBeenCalled();
});

test('guardUnsaved reads the page as it is when the move starts, not when it was set up', () => {
	confirmWith(false);
	let changed = false;
	guardUnsaved(() => changed);
	const first = leave('link');
	before(first);
	expect(first.cancel).not.toHaveBeenCalled();

	changed = true;
	const second = leave('link');
	before(second);
	expect(second.cancel).toHaveBeenCalledOnce();

	// A saved page marks itself as leaving before it goes.
	changed = false;
	const third = leave('link');
	before(third);
	expect(third.cancel).not.toHaveBeenCalled();
});
