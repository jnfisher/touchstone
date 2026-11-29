import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { ItemFacts, Pane } from '$lib/detail';
import { SAMPLE_ARMOUR_PANE, SAMPLE_WEAPON_PANE } from '$lib/detail.samples';
import type { DetailContext } from '../view';
import ItemDetail from './ItemDetail.svelte';

const ctx: DetailContext = {
	kind: 'items',
	slug: 'weapons',
	number: SAMPLE_WEAPON_PANE.number,
	mode: 'panel',
	hasCharacter: true,
	hideNumbers: false
};

// Vitest runs in Node with no DOM, so the sections are checked on the server-rendered markup.
const html = (pane: Pane) => render(ItemDetail, { props: { pane, ctx } }).body;
const withItem = (pane: Pane, o: Partial<ItemFacts>): Pane => ({ ...pane, item: { ...pane.item!, ...o } });
/** The opening tag of the chip that links to `href`. */
const chip = (markup: string, href: string) => new RegExp(`<a\\b[^>]*href="${href}"[^>]*>`).exec(markup)?.[0] ?? '';

describe('item detail', () => {
	it('lays the sections out in order', () => {
		const out = html(SAMPLE_WEAPON_PANE);
		const at = [
			'data-testid="item-detail"',
			'data-testid="item-usable"',
			'data-testid="requirements"',
			'data-testid="pane-compare"',
			'data-testid="item-damage"',
			'data-testid="item-abilities"',
			'data-testid="item-casts"',
			'data-testid="item-restrictions"',
			'data-testid="item-facts"'
		].map((id) => out.indexOf(id));
		expect(at.every((i) => i >= 0)).toBe(true);
		expect(at).toEqual([...at].sort((a, b) => a - b));
		expect(out).toContain('href="/spells/9101"');
	});

	it('leaves out the sections with nothing to show', () => {
		const out = html(SAMPLE_ARMOUR_PANE);
		for (const id of ['item-usable', 'requirements', 'pane-compare', 'item-damage', 'item-casts', 'item-restrictions']) {
			expect(out).not.toContain(`data-testid="${id}"`);
		}
		expect(out).toContain('data-testid="item-abilities"');
		expect(out).toContain('Cannot be dropped');
	});

	it("marks only the character's own class or race, and only when it is allowed", () => {
		// the sample's character is of another class: nothing is marked
		expect(chip(html(SAMPLE_WEAPON_PANE), '/classes/91')).not.toContain('text-positive');

		const allowed = html(
			withItem(SAMPLE_WEAPON_PANE, {
				class_ok: [{ number: 92, name: 'Other Class' }],
				races: [
					{ number: 71, name: 'Sample Race' },
					{ number: 72, name: 'Other Race' }
				],
				negates: [{ number: 9102, name: 'test mend' }],
				requirements: [
					{ id: 'class', label: 'Class', need: 'Sample Class', have: 'Other Class', met: true },
					{ id: 'race', label: 'Race', need: 'Sample Race, Other Race', have: 'Sample Race', met: true }
				]
			})
		);
		expect(chip(allowed, '/classes/91')).not.toContain('text-positive');
		expect(chip(allowed, '/classes/92')).toContain('text-positive');
		expect(chip(allowed, '/races/71')).toContain('text-positive');
		expect(chip(allowed, '/races/72')).not.toContain('text-positive');
		expect(chip(allowed, '/spells/9102')).not.toBe('');

		// the character's own race, but the item bars it
		const barred = html(
			withItem(SAMPLE_WEAPON_PANE, {
				races: [{ number: 72, name: 'Other Race' }],
				requirements: [{ id: 'race', label: 'Race', need: 'Other Race', have: 'Sample Race', met: false }]
			})
		);
		expect(chip(barred, '/races/72')).not.toContain('text-positive');
	});

	it('falls back to the generic body without the typed item', () => {
		const { item: _, ...bare } = SAMPLE_WEAPON_PANE;
		const out = html(bare as Pane);
		expect(out).toContain('data-testid="item-detail"');
		expect(out).toContain('data-testid="pane-group"');
		expect(out).not.toContain('data-testid="item-facts"');
	});
});
