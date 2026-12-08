import type { Go } from './run';

// An empty result means the climb had no other try, so the card holds it as a draft.
export function withoutLastSend(goes: Go[]): Go[] {
	const i = goes.lastIndexOf('send');
	return i < 0 ? [...goes] : goes.filter((_, j) => j !== i);
}
