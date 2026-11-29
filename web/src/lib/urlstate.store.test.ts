import { beforeEach, describe, expect, it, vi } from 'vitest';

// The address and the router as plain objects: `goto` lands at once (a microtask later), as SvelteKit's does
// for a query change on the same page.
const nav = vi.hoisted(() => {
	const state = { url: new URL('http://touchstone.test/weapons'), to: null as { url: URL } | null };
	const gotos: string[] = [];
	return {
		state,
		gotos,
		goto: (to: string) => {
			gotos.push(to);
			state.url = new URL(to, state.url);
			return Promise.resolve();
		},
		/** A navigation the module did not start: Back, Forward or a link. */
		visit: (to: string) => {
			state.url = new URL(to, state.url);
		}
	};
});
vi.mock('$app/navigation', () => ({ goto: nav.goto }));
vi.mock('$app/state', () => ({
	page: {
		get url() {
			return nav.state.url;
		}
	},
	navigating: {
		get to() {
			return nav.state.to;
		}
	}
}));

const { query } = await import('./urlstate.svelte');

const settled = () => new Promise((r) => setTimeout(r, 400));

describe('query store', () => {
	beforeEach(async () => {
		await settled();
		nav.gotos.length = 0;
		nav.visit('/weapons');
	});

	it("is writing until the page's own write lands, and not after", async () => {
		query.set({ sel: 5 });
		expect(query.writing).toBe(true);
		await settled();
		expect(nav.gotos).toEqual(['/weapons?sel=5']);
		expect(query.writing).toBe(false);
	});

	it('takes a Back that comes while a write waits, and drops the waiting write', async () => {
		// the first write goes at once; the second waits out the spacing
		query.set({ sel: 5 });
		await Promise.resolve();
		await Promise.resolve();
		query.set({ sel: 6 });
		expect(query.writing).toBe(true);
		nav.visit('/weapons?sel=2');
		// the page copies the address it was taken to, at once and not 320 ms later
		expect(query.writing).toBe(false);
		await settled();
		expect(nav.gotos).toEqual(['/weapons?sel=5']);
		expect(nav.state.url.search).toBe('?sel=2');
	});

	it('takes a link to the same page while a write waits', async () => {
		query.set({ q: 'orc' });
		await Promise.resolve();
		await Promise.resolve();
		query.set({ q: 'orcs' });
		nav.visit('/weapons?q=elf');
		expect(query.writing).toBe(false);
		// a change made after the link is written on top of it
		query.set({ sel: 3 });
		await settled();
		expect(nav.state.url.search).toBe('?q=elf&sel=3');
	});
});
