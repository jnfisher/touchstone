import { describe, expect, it } from 'vitest';
import {
	activeCount,
	clearAll,
	clearOne,
	emptyValues,
	fromQuery,
	isActive,
	offValue,
	ownParams,
	pills,
	setValue,
	toQuery,
	toggleFacet,
	type FilterDef,
	type FilterValues
} from './model';

// One def of every kind, plus the three relations a def can have: `needs`, `pillOf` and `place: 'custom'`.
const defs: FilterDef[] = [
	{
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
	},
	{
		id: 'kind',
		param: 'kind',
		kind: 'facet',
		label: 'Type',
		options: [
			{ value: 'blunt', label: 'Blunt' },
			{ value: 'sharp', label: 'Sharp' }
		]
	},
	{ id: 'magic', param: 'magic', kind: 'toggle', label: 'Magical only' },
	{
		id: 'max',
		param: 'max',
		kind: 'number',
		label: 'Level',
		min: 0,
		max: 999,
		pill: (value, values) => `Level ${value} or less${values.basis === 'item' ? ' (item level)' : ''}`
	},
	{
		id: 'align',
		param: 'align',
		kind: 'select',
		label: 'Alignment',
		options: [
			{ value: 'good', label: 'Good' },
			{ value: 'evil', label: 'Evil' }
		]
	},
	{ id: 'name', param: 'name', kind: 'text', label: 'Name' },
	{
		id: 'basis',
		param: 'basis',
		kind: 'select',
		label: 'Level of',
		needs: 'max',
		pillOf: 'max',
		options: [
			{ value: 'character', label: 'Character' },
			{ value: 'item', label: 'Item' }
		]
	},
	{ id: 'ahead', param: 'ahead', kind: 'number', label: 'Levels ahead', min: 0, place: 'custom' }
];

const off: FilterValues = {
	slot: [],
	kind: '',
	magic: false,
	max: null,
	align: '',
	name: '',
	basis: '',
	ahead: null
};

// Every def active, each value already in its normalised form.
const mixed: FilterValues = {
	slot: ['head', 'eyes'],
	kind: 'sharp',
	magic: true,
	max: 20,
	align: 'evil',
	name: 'long sword',
	basis: 'item',
	ahead: 5
};

const set = (id: string, value: Parameters<typeof setValue>[3], from: FilterValues = off) =>
	setValue(defs, from, id, value)[id];
const read = (query: string) => fromQuery(defs, (param) => new URLSearchParams(query).get(param));
const def = (id: string) => defs.find((d) => d.id === id)!;

describe('filter model', () => {
	it('everything starts off', () => {
		expect(emptyValues(defs)).toEqual(off);
		expect(defs.map((d) => offValue(d))).toEqual([[], '', false, null, '', '', '', null]);
		expect(defs.filter((d) => isActive(defs, emptyValues(defs), d.id))).toEqual([]);
		expect(activeCount(defs, emptyValues(defs))).toBe(0);
		// A values object that has not heard of a def yet is off for it too.
		expect(defs.filter((d) => isActive(defs, {}, d.id))).toEqual([]);
		expect(isActive(defs, mixed, 'nothing')).toBe(false);
	});

	it('setValue clamps numbers and drops unknown options', () => {
		expect(set('max', 1500)).toBe(999);
		expect(set('max', -3)).toBe(0);
		expect(set('max', 12.9)).toBe(12);
		expect(set('max', ' 42 ')).toBe(42);
		expect(set('max', 'twelve')).toBeNull();
		expect(set('max', true)).toBeNull();
		expect(set('align', 'evil')).toBe('evil');
		expect(set('align', 'neutral')).toBe('');
		expect(set('align', 3)).toBe('');
		expect(set('kind', 'sharp')).toBe('sharp');
		expect(set('kind', 'pointy')).toBe('');
		// Options order, whatever order the values arrive in.
		expect(set('slot', ['eyes', 'nope', 'head', 'eyes'])).toEqual(['head', 'eyes']);
		expect(set('slot', 'head')).toEqual([]);
		expect(set('magic', true)).toBe(true);
		expect(set('magic', 'true')).toBe(false);
		// The input is left alone, and so is everything for an id no def has.
		const before = { ...off };
		expect(setValue(defs, off, 'max', 7)).toEqual({ ...off, max: 7 });
		expect(off).toEqual(before);
		expect(setValue(defs, off, 'nothing', 7)).toBe(off);
	});

	it('a select with no options yet keeps its value', () => {
		const later: FilterDef[] = [
			{ id: 'shop', param: 'shop', kind: 'select', label: 'Shop' },
			{ id: 'zone', param: 'zone', kind: 'facet', label: 'Zone', options: [] },
			{ id: 'tags', param: 'tags', kind: 'facet', label: 'Tags', multiple: true }
		];
		expect(setValue(later, {}, 'shop', '17').shop).toBe('17');
		expect(setValue(later, {}, 'zone', 'north').zone).toBe('north');
		expect(setValue(later, {}, 'tags', ['b', 'a', '', 'b']).tags).toEqual(['b', 'a']);
		expect(fromQuery(later, (param) => ({ shop: '17', tags: 'b,a' })[param] ?? null)).toEqual({
			shop: '17',
			zone: '',
			tags: ['b', 'a']
		});
		expect(pills(later, { shop: '17' })).toEqual([{ id: 'shop', text: 'Shop: 17' }]);
	});

	it('a def that needs another is inactive until that one is active', () => {
		const alone = { ...off, basis: 'item' };
		expect(isActive(defs, alone, 'basis')).toBe(false);
		expect(toQuery(defs, alone)).toEqual({});
		const both = { ...alone, max: 20 };
		expect(isActive(defs, both, 'basis')).toBe(true);
		expect(toQuery(defs, both)).toEqual({ max: '20', basis: 'item' });
		// Shown in the number's pill, so it is not a second active filter.
		expect(activeCount(defs, both)).toBe(1);
		// Two defs that need each other are never active, rather than never answered.
		const loop: FilterDef[] = [
			{ id: 'a', param: 'a', kind: 'toggle', label: 'A', needs: 'b' },
			{ id: 'b', param: 'b', kind: 'toggle', label: 'B', needs: 'a' }
		];
		expect(isActive(loop, { a: true, b: true }, 'a')).toBe(false);
	});

	it('toggleFacet toggles single and multiple', () => {
		expect(toggleFacet(def('kind'), '', 'sharp')).toBe('sharp');
		expect(toggleFacet(def('kind'), 'sharp', 'blunt')).toBe('blunt');
		expect(toggleFacet(def('kind'), 'sharp', 'sharp')).toBe('');
		expect(toggleFacet(def('slot'), [], 'eyes')).toEqual(['eyes']);
		expect(toggleFacet(def('slot'), ['eyes'], 'head')).toEqual(['head', 'eyes']);
		expect(toggleFacet(def('slot'), ['head', 'eyes'], 'head')).toEqual(['eyes']);
		expect(toggleFacet(def('slot'), ['eyes'], 'eyes')).toEqual([]);
	});

	it("pills use the def's wording or the default by kind", () => {
		// No pill for the two facets, for `basis` (it is in the Level pill) or for the custom `ahead`.
		expect(pills(defs, mixed)).toEqual([
			{ id: 'magic', text: 'Magical only' },
			{ id: 'max', text: 'Level 20 or less (item level)' },
			{ id: 'align', text: 'Alignment: Evil' },
			{ id: 'name', text: 'Name: long sword' }
		]);
		const plain = defs.map((d) => (d.id === 'max' ? { ...d, pill: undefined } : d));
		expect(pills(plain, { ...off, max: 0 })).toEqual([{ id: 'max', text: 'Level 0' }]);
		expect(pills(defs, off)).toEqual([]);
		expect(activeCount(defs, mixed)).toBe(6);
	});

	it('clearOne also clears what hangs on it', () => {
		expect(clearOne(defs, mixed, 'max')).toEqual({ ...mixed, max: null, basis: '' });
		expect(clearOne(defs, mixed, 'slot')).toEqual({ ...mixed, slot: [] });
		// The owner of a custom def clears it this way.
		expect(clearOne(defs, mixed, 'ahead')).toEqual({ ...mixed, ahead: null });
		expect(clearOne(defs, mixed, 'nothing')).toBe(mixed);
		const chain: FilterDef[] = [
			{ id: 'a', param: 'a', kind: 'toggle', label: 'A' },
			{ id: 'b', param: 'b', kind: 'toggle', label: 'B', needs: 'a' },
			{ id: 'c', param: 'c', kind: 'number', label: 'C', needs: 'b' },
			{ id: 'd', param: 'd', kind: 'toggle', label: 'D' }
		];
		expect(clearOne(chain, { a: true, b: true, c: 3, d: true }, 'a')).toEqual({ a: false, b: false, c: null, d: true });
	});

	it('clearAll leaves custom defs alone', () => {
		expect(clearAll(defs, mixed)).toEqual({ ...off, ahead: 5 });
		expect(mixed.max).toBe(20);
	});

	it('toQuery writes only active defs', () => {
		expect(toQuery(defs, off)).toEqual({});
		expect(toQuery(defs, { ...off, slot: ['head'], max: 0, name: '   ' })).toEqual({ slot: 'head', max: '0' });
		expect(toQuery(defs, mixed)).toEqual({
			slot: 'head,eyes',
			kind: 'sharp',
			magic: '1',
			max: '20',
			align: 'evil',
			name: 'long sword',
			basis: 'item',
			ahead: '5'
		});
	});

	it('fromQuery reads them back', () => {
		const query = toQuery(defs, mixed);
		expect(fromQuery(defs, (param) => query[param] ?? null)).toEqual(mixed);
		expect(read(new URLSearchParams(query).toString())).toEqual(mixed);
		expect(read('')).toEqual(off);
	});

	it('fromQuery survives junk', () => {
		expect(read('slot=nope,head').slot).toEqual(['head']);
		expect(read('max=abc').max).toBeNull();
		expect(read('max=').max).toBeNull();
		// The clamp, not a rejection.
		expect(read('max=-5').max).toBe(0);
		expect(read('max=0').max).toBe(0);
		expect(read('magic=yes').magic).toBe(false);
		expect(read('kind=pointy&align=neutral')).toEqual(off);
		// `q`, `sort` and `sel` are the list's own, and anything else in the address is somebody's.
		expect(read('q=sword&sort=name&sel=12&colour=red')).toEqual(off);
	});

	it('zero is a value, blank is no limit', () => {
		expect(set('max', 0)).toBe(0);
		expect(set('max', '0')).toBe(0);
		expect(set('max', '')).toBeNull();
		expect(set('max', '  ')).toBeNull();
		expect(set('max', null)).toBeNull();
		expect(isActive(defs, { ...off, max: 0 }, 'max')).toBe(true);
		expect(isActive(defs, { ...off, max: null }, 'max')).toBe(false);
		// A fraction below zero truncates to plain 0, not -0.
		expect(Object.is(set('ahead', -0.5), 0)).toBe(true);
	});

	it('text keeps what was typed and the address gets it trimmed', () => {
		const typed = setValue(defs, off, 'name', '  long sword ');
		expect(typed.name).toBe('  long sword ');
		expect(toQuery(defs, typed)).toEqual({ name: 'long sword' });
		expect(pills(defs, typed)).toEqual([{ id: 'name', text: 'Name: long sword' }]);
		expect(set('name', '   ')).toBe('   ');
		expect(isActive(defs, { ...off, name: '   ' }, 'name')).toBe(false);
		expect(set('name', 12)).toBe('');
	});

	it('ownParams lists every param', () => {
		expect(ownParams(defs)).toEqual(['slot', 'kind', 'magic', 'max', 'align', 'name', 'basis', 'ahead']);
	});
});
