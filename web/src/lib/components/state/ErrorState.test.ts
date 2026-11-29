import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import ErrorState from './ErrorState.svelte';

// Vitest runs in Node with no DOM, so the states are checked on the server-rendered markup.
/** What a reader sees, with a bar where a tag was. */
const shown = (markup: string) => markup.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '|');

describe('ErrorState in a line', () => {
	it('keeps the paragraph without a retry', () => {
		const out = render(ErrorState, { props: { inline: true, title: 'The list could not be refreshed', error: 'boom', testid: 'eval-error' } }).body;
		expect(out).toMatch(/<p\b[^>]*role="alert"[^>]*data-testid="eval-error"/);
		expect(out).not.toContain('<button');
		expect(shown(out)).toContain('The list could not be refreshed: boom');
	});

	it('adds Try again beside the line when there is something to ask again', () => {
		const out = render(ErrorState, {
			props: { inline: true, title: 'The list could not be refreshed', error: 'boom', testid: 'eval-error', onretry: () => {} }
		}).body;
		expect(out).toMatch(/<div\b[^>]*role="alert"[^>]*data-testid="eval-error"/);
		expect(out).toMatch(/<button\b[^>]*data-testid="eval-error-retry"/);
		expect(shown(out)).toContain('The list could not be refreshed: boom');
		expect(shown(out)).toContain('Try again');
	});
});
