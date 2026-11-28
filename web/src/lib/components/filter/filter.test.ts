import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { FacetChips, FilterBar, FilterFields, FilterPills, type FilterDef } from './index';
import barSource from './FilterBar.svelte?raw';

const slot: FilterDef = {
	id: 'slot',
	param: 'slot',
	kind: 'facet',
	label: 'Slot',
	multiple: true,
	options: [
		{ value: 'head', label: 'Head' },
		{ value: 'ears', label: 'Ears' },
		{ value: 'eyes', label: 'Eyes' }
	]
};

const defs: FilterDef[] = [
	slot,
	{ id: 'magic', param: 'magic', kind: 'toggle', label: 'Magical only', hint: 'Leaves out plain gear' },
	{ id: 'max', param: 'max', kind: 'number', label: 'Level', min: 0, group: 'Limits' },
	{ id: 'basis', param: 'basis', kind: 'select', label: 'Level of', needs: 'max', pillOf: 'max', group: 'Limits' },
	{ id: 'name', param: 'name', kind: 'text', label: 'Name', placeholder: 'part of a name' },
	{ id: 'ahead', param: 'ahead', kind: 'number', label: 'Levels ahead', place: 'custom' }
];

const noop = () => {};
const count = (html: string, needle: string) => html.split(needle).length - 1;

describe('filter bar pieces', () => {
	it('facet chips show counts and hide empty options', () => {
		const html = render(FacetChips, {
			props: { def: slot, value: [], counts: { head: 41, ears: 3, eyes: 0 }, onchange: noop }
		}).body;
		expect(html).toContain('data-testid="facet-slot"');
		expect(html).toContain('data-testid="facet-slot-all"');
		expect(html).toContain('data-testid="facet-slot-head"');
		expect(html).toContain('>41<');
		expect(html).not.toContain('facet-slot-eyes');
		// "All" is the pressed chip while nothing is chosen.
		expect(count(html, 'aria-pressed="true"')).toBe(1);
	});

	it('a chosen option stays when it has no rows, and every option shows without counts', () => {
		const chosen = render(FacetChips, {
			props: { def: slot, value: ['eyes'], counts: { head: 41 }, onchange: noop }
		}).body;
		expect(chosen).toContain('facet-slot-eyes');
		expect(chosen).not.toContain('facet-slot-ears');
		const all = render(FacetChips, { props: { def: slot, value: [], onchange: noop } }).body;
		expect(count(all, 'data-testid="facet-slot-')).toBe(4);
		expect(all).not.toContain('data-slot="chip-count"');
	});

	it('pills carry remove buttons', () => {
		const html = render(FilterPills, {
			props: { pills: [{ id: 'max', text: 'Level 20 or less' }], onremove: noop }
		}).body;
		expect(html).toContain('data-testid="filter-pill-max"');
		expect(html).toContain('aria-label="Remove filter: Level 20 or less"');
		expect(render(FilterPills, { props: { pills: [], onremove: noop } }).body).not.toContain('filter-pill-');
	});

	it('fields are grouped, and a field that needs another waits for it', () => {
		const html = render(FilterFields, { props: { defs, values: {}, onchange: noop } }).body;
		const at = (id: string) => html.indexOf(`data-testid="filter-field-${id}"`);
		// Ungrouped first, then the group under its heading; no field for the facet or the custom def.
		expect(at('magic')).toBeGreaterThan(-1);
		expect(at('name')).toBeGreaterThan(at('magic'));
		expect(html.indexOf('>Limits<')).toBeGreaterThan(at('name'));
		expect(at('max')).toBeGreaterThan(html.indexOf('>Limits<'));
		expect(at('basis')).toBeGreaterThan(at('max'));
		expect(at('slot')).toBe(-1);
		expect(at('ahead')).toBe(-1);
		expect(html).toContain('placeholder="no limit"');
		expect(html).toContain('placeholder="part of a name"');
		expect(html).toContain('Leaves out plain gear');
		expect(count(html, ' disabled=""')).toBe(1);
		const met = render(FilterFields, { props: { defs, values: { max: 0 }, onchange: noop } }).body;
		expect(count(met, ' disabled=""')).toBe(0);
		expect(met).toContain('value="0"');
	});

	it('the bar draws the title plain, the count when ready, and "Clear all" only when there is something to clear', () => {
		const idle = render(FilterBar, { props: { title: 'Armour', shown: 1234, total: 5678, defs, values: {} } }).body;
		expect(idle).toMatch(/<h2[^>]*data-testid="title"[^>]*>Armour<\/h2>/);
		expect(idle).toMatch(/<span[^>]*data-testid="count"[^>]*>1,234 of 5,678<\/span>/);
		expect(idle).toContain('data-active="false"');
		expect(idle).toContain('data-testid="filter-add"');
		expect(idle).toContain('data-testid="facet-slot"');
		expect(idle).not.toContain('filter-clear');
		expect(idle).not.toContain('filter-pill-');

		const busy = render(FilterBar, {
			props: { title: 'Armour', shown: 0, total: 0, ready: false, defs, values: { slot: ['head'], max: 20 } }
		}).body;
		expect(busy).toMatch(/<span[^>]*data-testid="count"[^>]*><\/span>/);
		expect(busy).toMatch(/<h2[^>]*data-testid="title"[^>]*>Armour<\/h2>/);
		expect(busy).toContain('data-active="true"');
		expect(busy).toContain('data-testid="filter-pill-max"');
		expect(busy).toContain('data-testid="filter-clear"');

		// A custom def is its owner's: it neither marks the bar active nor offers "Clear all".
		const custom = render(FilterBar, { props: { title: 'Armour', shown: 1, total: 1, defs, values: { ahead: 5 } } }).body;
		expect(custom).toContain('data-active="false"');
		expect(custom).not.toContain('filter-clear');

		const searching = render(FilterBar, { props: { title: 'Armour', shown: 1, total: 1, search: 'helm' } }).body;
		expect(searching).toContain('data-testid="filter-clear"');
		expect(searching).not.toContain('filter-add');
		expect(searching).not.toContain('data-testid="facet-');
	});

	it('the bar carries the hooks the shell, the scripts and the lists look for', () => {
		for (const hook of [
			'data-testid="filter-bar"',
			'data-testid="title"',
			'data-testid="count"',
			'data-testid="list-search"',
			'data-list-filter',
			'data-testid="filter-add"',
			'data-testid="filter-clear"'
		]) {
			expect(barSource, hook).toContain(hook);
		}
		// A filtered list is shown by its pills and count, never by a starred title; `/` is the shell's key.
		expect(barSource).not.toContain('*{title}*');
		expect(barSource).not.toContain('svelte:window');
	});
});
