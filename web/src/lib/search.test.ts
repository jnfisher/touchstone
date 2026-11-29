import { describe, expect, it } from 'vitest';
import type { Item, Monster, Spell } from './api';
import { KIND_LABEL, buildIndex, directRoom, fold, roomEntries, searchIndex, withRooms, type SearchTables } from './search';

const item = (number: number, name: string, o: Partial<Item> = {}) =>
	({ number, name, item_type: 0, worn: 0, in_game: true, ...o }) as Item;
const monster = (number: number, name: string, o: Partial<Monster> = {}) => ({ number, name, in_game: true, ...o }) as Monster;

const tables = (): SearchTables => ({
	items: [
		item(1, 'Short Sword', { item_type: 1 }),
		item(2, 'Long Sword', { item_type: 1 }),
		item(3, 'Plate Mail', { item_type: 0, worn: 3 }),
		item(4, 'Rope', { item_type: 2 }),
		item(5, 'Lost Thing', { item_type: 2, in_game: false }),
		item(6, 'Odd Trinket', { item_type: 0, worn: 0 })
	],
	monsters: [monster(10, 'Giant Rat'), monster(11, 'Rat')],
	spells: [{ number: 20, name: 'Fireball', learnable: true, magery: 1, req_level: 1 } as unknown as Spell],
	shops: [{ number: 30, name: 'Smith', in_game: true } as never],
	classes: [{ number: 40, name: 'Warrior' } as never],
	races: [{ number: 50, name: 'Elf' } as never]
});
const pages = [{ id: 'weapons', label: 'Weapons', href: '/weapons' }];
const index = () => buildIndex(tables(), 1.83, pages);

describe('search index', () => {
	it('folds case, accents and spaces', () => {
		expect(fold('  Crème   BRÛLÉE ')).toBe('creme brulee');
	});

	it('indexes what the lists show, each item under one tab', () => {
		const idx = index();
		const of = (n: number) => idx.filter((e) => e.number === n && e.kind !== 'monsters' && e.kind !== 'spells');
		expect(of(1).map((e) => [e.kind, e.href])).toEqual([['weapons', '/weapons/1']]);
		expect(of(3).map((e) => e.kind)).toEqual(['armour']);
		expect(of(4).map((e) => e.kind)).toEqual(['items']);
		expect(idx.some((e) => e.name === 'Lost Thing')).toBe(false);
		expect(idx.filter((e) => e.name === 'Odd Trinket').map((e) => e.kind)).toEqual(['items']);
	});

	it('an empty query lists the pages', () => {
		// more pages than a group keeps for a typed query: with nothing typed none is left out
		const many = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, label: `Page ${i}`, href: `/p${i}` }));
		const g = searchIndex(buildIndex(tables(), 1.83, many), '  ');
		expect(g).toHaveLength(1);
		expect(g[0].kind).toBe('page');
		expect(g[0].label).toBe(KIND_LABEL.page);
		expect(g[0].entries.map((e) => e.href)).toEqual(many.map((p) => p.href));
		expect(g[0].more).toBe(0);
	});

	it('ranks an exact name over a prefix over a word start over a substring', () => {
		const mk = (name: string, n: number) => ({ kind: 'items' as const, id: String(n), name, folded: fold(name), href: '' });
		const idx = [mk('Xratx', 1), mk('Big Rat', 2), mk('Rattle', 3), mk('Rat', 4)];
		expect(searchIndex(idx, 'rat')[0].entries.map((e) => e.name)).toEqual(['Rat', 'Rattle', 'Big Rat', 'Xratx']);
	});

	it('finds a record by its number', () => {
		// 'Rat 11' starts a word with the digits and has the shorter name, and still comes after record 11
		const t = { ...tables(), monsters: [monster(12, 'Rat 11'), monster(11, 'Giant Rat')] };
		const g = searchIndex(buildIndex(t, 1.83, pages), '11').find((x) => x.kind === 'monsters')!;
		expect(g.entries.map((e) => e.number)).toEqual([11, 12]);
		expect(g.entries[0].href).toBe('/monsters/11');
	});

	it('keeps six per kind and counts the rest', () => {
		const many = { ...tables(), monsters: Array.from({ length: 8 }, (_, i) => monster(100 + i, `Goblin ${i}`)) };
		const g = searchIndex(buildIndex(many, 1.83, pages), 'goblin')[0];
		expect(g.entries).toHaveLength(6);
		expect(g.more).toBe(2);
	});

	it('groups in a fixed order', () => {
		const rooms = roomEntries([{ map: 1, room: 2, name: 'Weapon room' }]);
		const kinds = withRooms(searchIndex(index(), 'n'), rooms).map((g) => g.kind);
		expect(kinds).toEqual(['page', 'weapons', 'items', 'monsters', 'rooms']);
	});

	it('reads a map/room query', () => {
		expect(directRoom('1/224')?.href).toBe('/rooms/1/224');
		expect(directRoom('sword')).toBeUndefined();
	});

	it('names rooms', () => {
		const r = roomEntries([
			{ map: 1, room: 2, name: 'Hall' },
			{ map: 3, room: 4, name: '' }
		]);
		expect(r.map((e) => [e.id, e.name])).toEqual([
			['1/2', 'Hall'],
			['3/4', '(no name)']
		]);
	});
});
