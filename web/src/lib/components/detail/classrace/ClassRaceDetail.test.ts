import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Pane } from '$lib/detail';
import { SAMPLE_CLASS_PANE, SAMPLE_RACE_PANE } from '$lib/detail.samples';
import type { DetailContext } from '../view';
import ClassDetail from './ClassDetail.svelte';
import RaceDetail from './RaceDetail.svelte';

const ctx = (pane: Pane): DetailContext => ({
	kind: pane.kind,
	slug: pane.kind === 'classes' ? 'classes' : 'races',
	number: pane.number,
	mode: 'panel',
	hasCharacter: false,
	hideNumbers: false
});

// Vitest runs in Node with no DOM and effects do not run on the server, so this is each view before
// its build arrives.
const classHtml = (pane: Pane) => render(ClassDetail, { props: { pane, ctx: ctx(pane) } }).body;
const raceHtml = (pane: Pane) => render(RaceDetail, { props: { pane, ctx: ctx(pane) } }).body;
/** Built, not written out: the card's checks count the places that carry a test id. */
const id = (name: string) => `data-testid="${name}"`;
/** The text of the markup, one space between the pieces. */
const words = (markup: string) =>
	markup
		.replace(/<!--.*?-->/g, '')
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ');

describe('class detail view', () => {
	it('shows the kinds of equipment, the abilities and the build', () => {
		const out = classHtml(SAMPLE_CLASS_PANE);
		const at = [id('class-detail'), id('class-abilities'), id('class-race-builder'), id('builder-other'), id('exp-table')].map(
			(s) => out.indexOf(s)
		);
		expect(at.every((i) => i >= 0)).toBe(true);
		expect(at).toEqual([...at].sort((a, b) => a - b));
		const text = words(out);
		expect(text).toContain('Weapons Any Weapon');
		expect(text).toContain('Armour Chainmail');
		expect(text).toContain('Accuracy +5');
		expect(text).toContain('Dodge +10');
		// a class is paired with a race
		expect(text).toContain('With a race');
		expect(out).toContain('aria-label="Race"');
	});

	it('leaves the abilities out when the class has none', () => {
		const out = classHtml({ ...SAMPLE_CLASS_PANE, class: { ...SAMPLE_CLASS_PANE.class!, abilities: [] } });
		expect(out).not.toContain(id('class-abilities'));
		expect(out).toContain(id('class-race-builder'));
	});

	it('falls back to the generic rows without typed facts', () => {
		const out = classHtml({ ...SAMPLE_CLASS_PANE, class: undefined });
		expect(out).toContain(id('pane-group'));
		expect(out).not.toContain(id('class-race-builder'));
	});
});

describe('race detail view', () => {
	it('shows the stat ranges as a table, the abilities and the build', () => {
		const out = raceHtml(SAMPLE_RACE_PANE);
		const at = [id('race-detail'), id('race-stats'), id('race-abilities'), id('class-race-builder'), id('exp-table')].map(
			(s) => out.indexOf(s)
		);
		expect(at.every((i) => i >= 0)).toBe(true);
		expect(at).toEqual([...at].sort((a, b) => a - b));
		const text = words(out);
		expect(text).toContain('Stat Min Max');
		expect(text).toContain('Agility 50 120');
		expect(text).toContain('Health 30 90');
		expect(text).toContain('Perception +10');
		// a race is paired with a class
		expect(text).toContain('With a class');
		expect(out).toContain('aria-label="Class"');
	});

	it('falls back to the generic rows without typed facts', () => {
		const out = raceHtml({ ...SAMPLE_RACE_PANE, race: undefined });
		expect(out).toContain(id('pane-group'));
		expect(out).not.toContain(id('race-stats'));
		expect(out).not.toContain(id('class-race-builder'));
	});
});
