import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
import { confirmSheet } from './confirm.svelte';

// It must run while the component starts. A reload or a closed tab can only get
// the browser's own prompt.
export function guardUnsaved(changed: () => boolean) {
	// A redirect asks again for the same move, so a yes holds until it lands.
	let agreed = false;
	beforeNavigate((navigation) => {
		if (agreed || !changed()) return;
		navigation.cancel();
		if (navigation.type === 'leave' || !navigation.to) return;
		const to = navigation.to.url;
		const back = navigation.type === 'popstate' ? ((navigation as { delta?: number }).delta ?? 0) : 0;
		void confirmSheet({ title: 'Discard your unsaved changes?', ok: 'Discard', danger: true }).then((ok) => {
			if (!ok) return;
			agreed = true;
			if (back) history.go(back);
			else void goto(to);
		});
	});
	afterNavigate(() => (agreed = false));
}
