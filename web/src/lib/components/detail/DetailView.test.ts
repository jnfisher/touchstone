import { describe, expect, it } from 'vitest';
import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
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
