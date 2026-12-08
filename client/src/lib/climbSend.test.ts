import { describe, expect, it } from 'vitest';
import { withoutLastSend } from './climbSend';

describe('withoutLastSend', () => {
	it('empties a flash', () => expect(withoutLastSend(['send'])).toEqual([]));
	it('keeps the tries before the send', () => expect(withoutLastSend(['attempt', 'attempt', 'send'])).toEqual(['attempt', 'attempt']));
	it('takes only the last send', () => expect(withoutLastSend(['send', 'attempt', 'send'])).toEqual(['send', 'attempt']));
	it('leaves a climb with no send', () => expect(withoutLastSend(['attempt'])).toEqual(['attempt']));
});

