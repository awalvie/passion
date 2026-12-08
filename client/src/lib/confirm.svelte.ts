export type Ask = {
	title: string;
	text?: string;
	ok: string;
	danger?: boolean;
	alt?: string;
};

export type Answer = 'ok' | 'alt' | 'cancel';

type Pending = Ask & { resolve: (a: Answer) => void };

export const asking = $state<{ current: Pending | null }>({ current: null });

// askSheet shows the confirm Sheet and says which button was pressed. A scrim
// tap or Escape is Cancel. A second ask while one is open cancels the first.
export function askSheet(ask: Ask): Promise<Answer> {
	asking.current?.resolve('cancel');
	return new Promise((resolve) => {
		asking.current = { ...ask, resolve };
	});
}

export async function confirmSheet(ask: Ask): Promise<boolean> {
	return (await askSheet(ask)) === 'ok';
}

export function answer(a: Answer) {
	const p = asking.current;
	if (!p) return;
	asking.current = null;
	p.resolve(a);
}
