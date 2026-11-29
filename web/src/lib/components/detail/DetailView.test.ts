import { describe, expect, it } from 'vitest';
import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import DetailHeader from './DetailHeader.svelte';
import DetailView from './DetailView.svelte';

const host = (testid: string) => createRawSnippet(() => ({ render: () => `<section data-testid="${testid}">host</section>` }));

const html = (props: Record<string, unknown>) =>
	render(DetailView, {
		props: { kind: 'items', slug: 'weapons', number: 7, title: 'Axe', before: host('host-before'), children: host('host-children'), ...props }
	}).body;

describe('DetailView', () => {
	// the Weapon Simulator puts its own numbers in `before`; they are not the item pane's to hide
	it("shows the host's parts while the pane is on its way and when it fails", () => {
		const loading = html({});
		expect(loading).toContain('data-testid="pane-loading"');
		expect(loading).toContain('data-testid="host-before"');
		expect(loading).toContain('data-testid="host-children"');
		const failed = html({ error: 'boom' });
		expect(failed).toContain('data-testid="detail-error"');
		expect(failed).toContain('data-testid="host-before"');
		expect(failed).toContain('data-testid="host-children"');
	});
});

describe('DetailHeader', () => {
	// a name cut off with an ellipsis could not be read anywhere in a narrow panel
	it('wraps a long name instead of cutting it', () => {
		const name = 'a very long record name that does not fit beside its number in a narrow panel';
		const body = render(DetailHeader, { props: { header: { name, number: 3, badges: [] }, mode: 'panel', hideNumber: false } }).body;
		const tag = body.match(/<h3[^>]*data-testid="detail-name"[^>]*>/)?.[0] ?? '';
		expect(tag).toContain('break-words');
		expect(tag).not.toContain('truncate');
		expect(body).toContain(name);
	});
});
