import { describe, expect, it } from 'vitest';
import { confirmer } from './confirm.svelte';

describe('confirmer', () => {
	it('resolves true or false by the answer and clears pending', async () => {
		const yes = confirmer.ask({ title: 'Delete?' });
		expect(confirmer.pending?.title).toBe('Delete?');
		confirmer.answer(true);
		expect(await yes).toBe(true);
		expect(confirmer.pending).toBeUndefined();

		const no = confirmer.ask({ title: 'Clear?' });
		confirmer.answer(false);
		expect(await no).toBe(false);
		expect(confirmer.pending).toBeUndefined();
	});

	it('answers an earlier question false when a second one is asked', async () => {
		const first = confirmer.ask({ title: 'One' });
		const second = confirmer.ask({ title: 'Two' });
		expect(await first).toBe(false);
		expect(confirmer.pending?.title).toBe('Two');
		confirmer.answer(true);
		expect(await second).toBe(true);
	});

	it('ignores an answer with nothing pending', () => {
		expect(() => confirmer.answer(true)).not.toThrow();
	});
});
