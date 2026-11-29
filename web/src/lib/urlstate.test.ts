import { describe, expect, it } from 'vitest';
import {
	PARAM,
	applyQuery,
	formatList,
	formatSorts,
	parseSorts,
	readFlag,
	readInt,
	readList,
	readText,
	sortsOf,
	type SortSpec
} from './urlstate';

const params = (search: string) => new URLSearchParams(search);

describe('query string', () => {
	it('applies a change and keeps the other keys in place', () => {
		expect(applyQuery('?q=orc&sel=5', { sel: 9 })).toBe('?q=orc&sel=9');
		// a key that is already there keeps its place, a new one goes to the end
		expect(applyQuery('?q=orc&sel=5', { q: 'elf' })).toBe('?q=elf&sel=5');
		expect(applyQuery('?q=orc&sel=5', { sort: '-dmg' })).toBe('?q=orc&sel=5&sort=-dmg');
		expect(applyQuery('', { b: 1, a: 2 })).toBe('?b=1&a=2');
		for (const gone of ['', null, undefined, false]) {
			expect(applyQuery('?q=orc&sel=5', { q: gone }), String(gone)).toBe('?sel=5');
		}
		expect(applyQuery('?sel=5', { sel: null })).toBe('');
		expect(applyQuery('', {})).toBe('');
		expect(applyQuery('', { upgrades: true })).toBe('?upgrades=1');
		// 0 is a value (the weapon list's record 0), not "nothing"
		expect(applyQuery('', { sel: 0 })).toBe('?sel=0');
		// the search of a URL and its parameters are both accepted
		expect(applyQuery(params('q=orc'), { sel: 2 })).toBe('?q=orc&sel=2');
		expect(applyQuery('q=orc', { sel: 2 })).toBe('?q=orc&sel=2');

		// a comma stays a comma, in a list and in typed text alike
		expect(applyQuery('?q=orc', { sort: '-dmg,name' })).toBe('?q=orc&sort=-dmg,name');
		expect(readText(params(applyQuery('', { q: 'a,b %2C' })), 'q')).toBe('a,b %2C');

		const odd = 'black & white +1';
		const written = applyQuery('', { q: odd });
		expect(written).not.toContain(' ');
		expect(written.split('&')).toHaveLength(1);
		expect(readText(params(written), 'q')).toBe(odd);
	});

	it('reads numbers, flags and lists', () => {
		const p = params('a=12&b=x&c=1.5&d=-3&e=1234567890&f=0&on=1&off=0&yes=true&l=a,,b%20&one=7');
		expect(readInt(p, 'a')).toBe(12);
		expect(readInt(p, 'b')).toBeUndefined();
		expect(readInt(p, 'c')).toBeUndefined();
		expect(readInt(p, 'd')).toBeUndefined();
		// ten digits: no longer sure to be an exact integer anywhere it is sent
		expect(readInt(p, 'e')).toBeUndefined();
		expect(readInt(p, 'f')).toBe(0);
		expect(readInt(p, 'missing')).toBeUndefined();

		expect(readFlag(p, 'on')).toBe(true);
		expect(readFlag(p, 'off')).toBe(false);
		expect(readFlag(p, 'yes')).toBe(false);
		expect(readFlag(p, 'missing')).toBe(false);

		expect(readText(p, 'b')).toBe('x');
		expect(readText(p, 'missing')).toBe('');

		expect(readList(p, 'l')).toEqual(['a', 'b']);
		expect(readList(p, 'one')).toEqual(['7']);
		expect(readList(p, 'missing')).toEqual([]);
		expect(formatList([])).toBeNull();
		expect(formatList(['head', 3])).toBe('head,3');
		expect(readList(params(applyQuery('', { slot: formatList(['head', 3]) })), 'slot')).toEqual(['head', '3']);
	});

	it('reads and writes sorts', () => {
		expect(parseSorts('-dmg,name')).toEqual([
			{ col: 'dmg', dir: 'desc' },
			{ col: 'name', dir: 'asc' }
		]);
		expect(parseSorts('')).toEqual([]);
		// not a column id, and a column named twice: its first use stands
		expect(parseSorts('na me,-dmg,dmg,-,--x,a.b')).toEqual([{ col: 'dmg', dir: 'desc' }]);
		// at most three
		expect(parseSorts('a,-b,c,d').map((s) => s.col)).toEqual(['a', 'b', 'c']);

		const byName: SortSpec = { col: 'name', dir: 'asc' };
		expect(formatSorts([])).toBeNull();
		expect(formatSorts([], byName)).toBeNull();
		expect(formatSorts([byName], byName)).toBeNull();
		// the default the other way round, or with a second column, is not the default
		expect(formatSorts([{ col: 'name', dir: 'desc' }], byName)).toBe('-name');
		expect(formatSorts([byName, { col: 'dmg', dir: 'desc' }], byName)).toBe('name,-dmg');
		expect(formatSorts([byName])).toBe('name');

		const x: SortSpec[] = [
			{ col: 'dmg', dir: 'desc' },
			{ col: 'name', dir: 'asc' },
			{ col: 'req_level', dir: 'desc' }
		];
		expect(parseSorts(formatSorts(x)!)).toEqual(x);
		// what cannot be read back is not written
		expect(formatSorts([...x, { col: 'num', dir: 'asc' }])).toBe(formatSorts(x));
		expect(formatSorts([{ col: 'a b', dir: 'asc' }])).toBeNull();
	});

	it("reads the grid's sort state in sort order", () => {
		expect(
			sortsOf([
				{ colId: 'num', sort: null, sortIndex: null },
				{ colId: 'name', sort: 'asc', sortIndex: 1 },
				{ colId: 'dmg', sort: 'desc', sortIndex: 0 },
				{ colId: 'speed' }
			])
		).toEqual([
			{ col: 'dmg', dir: 'desc' },
			{ col: 'name', dir: 'asc' }
		]);
		// a sorted column without an index comes after the ones that have one
		expect(
			sortsOf([
				{ colId: 'a', sort: 'asc' },
				{ colId: 'b', sort: 'desc', sortIndex: 0 }
			]).map((s) => s.col)
		).toEqual(['b', 'a']);
		expect(sortsOf([])).toEqual([]);
	});

	it('names the three shared parameters', () => {
		expect(PARAM).toEqual({ search: 'q', sort: 'sort', selected: 'sel' });
	});
});
