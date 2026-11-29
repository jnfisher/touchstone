import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Pane, SpellFacts } from '$lib/detail';
import { SAMPLE_SPELL_PANE } from '$lib/detail.samples';
import type { DetailContext } from '../view';
import SpellDetail from './SpellDetail.svelte';

const ctx: DetailContext = {
	kind: 'spells',
	slug: 'spells',
	number: SAMPLE_SPELL_PANE.number,
	mode: 'panel',
	hasCharacter: false,
	hideNumbers: false
};

// Vitest runs in Node with no DOM, so the sections are checked on the server-rendered markup.
const html = (pane: Pane) => render(SpellDetail, { props: { pane, ctx } }).body;
const withSpell = (o: Partial<SpellFacts>): Pane => ({ ...SAMPLE_SPELL_PANE, spell: { ...SAMPLE_SPELL_PANE.spell!, ...o } });

/** Built, not written out: the card's checks count the places that carry a test id. */
const id = (name: string) => `data-testid="${name}"`;
/** The opening tag of the box with that test id. */
const input = (name: string) => new RegExp(`<input\\b[^>]*${id(name)}[^>]*>`);

describe('spell detail view', () => {
	it('lays the sections out in order', () => {
		const out = html(withSpell({ usable: true }));
		const at = [
			id('spell-detail'),
			id('spell-usable'),
			id('spell-facts'),
			id('spell-classes'),
			id('spell-abilities'),
			id('spell-effect')
		].map((id) => out.indexOf(id));
		expect(at.every((i) => i >= 0)).toBe(true);
		expect(at).toEqual([...at].sort((a, b) => a - b));
		expect(out).toContain('You can cast this');
		expect(out).toContain('href="/classes/91"');
	});

	it('leaves out the sections with nothing to show', () => {
		// the sample was asked for without a character: no verdict
		expect(html(SAMPLE_SPELL_PANE)).not.toContain(id('spell-usable'));
		const bare = html(withSpell({ classes: [], abilities: [] }));
		expect(bare).not.toContain(id('spell-classes'));
		expect(bare).not.toContain(id('spell-abilities'));
		expect(bare).toContain(id('spell-level'));
	});

	it("starts the level picker at the cast's level only when the cast used the character", () => {
		const level = (pane: Pane) => input('spell-level').exec(html(pane))?.[0] ?? '';
		// the sample's cast is at level 20 without a character, the spell needs level 5
		expect(level(SAMPLE_SPELL_PANE)).toContain('value="5"');
		const cast = { ...SAMPLE_SPELL_PANE.spell!.cast!, uses_character: true };
		expect(level(withSpell({ cast }))).toContain('value="20"');
	});

	it('falls back to the generic rows without typed facts', () => {
		const out = html({ ...SAMPLE_SPELL_PANE, spell: undefined });
		expect(out).toContain(id('pane-group'));
		expect(out).not.toContain(id('spell-effect'));
	});
});
