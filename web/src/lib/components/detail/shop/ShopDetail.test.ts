import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Pane } from '$lib/detail';
import { SAMPLE_SHOP_PANE, SAMPLE_TRAINER_PANE } from '$lib/detail.samples';
import type { DetailContext } from '../view';
import ShopDetail from './ShopDetail.svelte';

const ctx = (pane: Pane): DetailContext => ({
	kind: 'shops',
	slug: 'shops',
	number: pane.number,
	mode: 'panel',
	hasCharacter: false,
	hideNumbers: false
});

// Vitest runs in Node with no DOM and effects do not run on the server, so this is the view before
// its prices arrive.
const html = (pane: Pane) => render(ShopDetail, { props: { pane, ctx: ctx(pane) } }).body;

/** Built, not written out: the card's checks count the places that carry a test id. */
const id = (name: string) => `data-testid="${name}"`;
/** The opening tag of the box with that test id. */
const input = (name: string) => new RegExp(`<input\\b[^>]*${id(name)}[^>]*>`);

describe('shop detail view', () => {
	it('shows the Charm box and the number of stocked items while the prices load', () => {
		const out = html(SAMPLE_SHOP_PANE);
		expect(out).toContain(id('shop-controls'));
		// no character and nothing typed: Charm 0, and no offer to go back to a Charm of 0
		expect(input('charm').exec(out)?.[0]).toContain('value="0"');
		expect(out).not.toContain(id('charm-mine'));
		// the sample stocks three items
		expect(out.replace(/<!--.*?-->/g, '')).toMatch(/Stock<span[^>]*>3<\/span>/);
		expect(out).not.toContain(id('price-table'));
	});

	it('gives a trainer no Charm box', () => {
		const out = html(SAMPLE_TRAINER_PANE);
		expect(out).toContain(id('shop-detail'));
		expect(out).not.toContain(id('shop-controls'));
	});

	it('falls back to the generic rows without typed facts', () => {
		const out = html({ ...SAMPLE_SHOP_PANE, shop: undefined });
		expect(out).toContain(id('pane-group'));
		expect(out).not.toContain(id('shop-controls'));
	});
});
