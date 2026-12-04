import { describe, expect, it, vi } from 'vitest';
import {
	bandLabel,
	createBossesClient,
	dropText,
	expText,
	groupBosses,
	magicText,
	matches,
	parseGroupBy,
	parseLevel,
	sortedDrops,
	type Boss
} from './bosses';
import { createBossesStore } from './bosses.svelte';

const boss = (o: Partial<Boss>): Boss => ({
	number: 1,
	name: 'x',
	area: 'Somewhere',
	room: [1, 1],
	room_name: 'Room',
	level: 10,
	band: 10,
	magic: 0,
	ac: 40,
	dr: 0,
	mr: 50,
	hp: 300,
	exp: 1000,
	damage: 40,
	regen_hours: 24,
	game_limit: 1,
	undead: false,
	drops: [],
	...o
});

const BISHOP = boss({ number: 174, name: 'dark bishop', area: 'Black Fortress', level: 17, band: 15 });
const WIZARD = boss({ number: 176, name: 'dark wizard', area: 'Black Fortress', level: 20, band: 20, magic: 0 });
const THRAG = boss({ number: 59, name: 'Thrag', area: 'Huge Cave', level: 12, band: 10 });
const DRAGON = boss({
	number: 185,
	name: 'adult red dragon',
	area: 'Obsidian Passage',
	level: 48,
	band: 45,
	magic: 4,
	drops: [
		{ item: 1, name: 'red dragon scale', percent: 5, chest: false },
		{ item: 2, name: 'dragon hoard', percent: 40, chest: true }
	]
});
const ALL = [DRAGON, WIZARD, BISHOP, THRAG];

describe('bosses', () => {
	it('groups by area, the areas in the order of their easiest boss', () => {
		const g = groupBosses(ALL, 'area');
		expect(g.map((x) => x.title)).toEqual(['Huge Cave', 'Black Fortress', 'Obsidian Passage']);
		expect(g[1].bosses.map((b) => b.name)).toEqual(['dark bishop', 'dark wizard']);
		expect(g[1].sub).toBe('Levels 17-20, 2 bosses');
		expect(g[0].sub).toBe('Level 12, 1 boss');
	});

	it('groups by five-level band', () => {
		const g = groupBosses(ALL, 'level');
		expect(g.map((x) => x.title)).toEqual(['Levels 10-14', 'Levels 15-19', 'Levels 20-24', 'Levels 45-49']);
		expect(g[0].sub).toBe('1 boss');
		expect(bandLabel(1)).toBe('Levels 1-4');
	});

	it('searches the name, the area, the room and the drops', () => {
		expect(matches(DRAGON, 'HOARD')).toBe(true);
		expect(matches(BISHOP, 'fortress')).toBe(true);
		expect(matches(BISHOP, 'room')).toBe(true);
		expect(matches(BISHOP, 'dragon')).toBe(false);
		expect(groupBosses(ALL, 'area', 'dark').flatMap((g) => g.bosses.map((b) => b.number))).toEqual([174, 176]);
	});

	it('keeps the bosses inside the level range', () => {
		const kept = (min?: number, max?: number) =>
			groupBosses(ALL, 'level', '', { min, max }).flatMap((g) => g.bosses.map((b) => b.level));
		expect(kept(15, 20)).toEqual([17, 20]);
		expect(kept(undefined, 12)).toEqual([12]);
		expect(kept(40)).toEqual([48]);
	});

	it('reads the boxes', () => {
		expect(parseLevel(' 15 ')).toBe(15);
		expect(parseLevel('0')).toBeUndefined();
		expect(parseLevel('abc')).toBeUndefined();
		expect(parseLevel('')).toBeUndefined();
		expect(parseGroupBy('level')).toBe('level');
		expect(parseGroupBy(null)).toBe('area');
		expect(parseGroupBy('nonsense')).toBe('area');
	});

	it('words the cells', () => {
		expect(magicText(4)).toBe('+4');
		expect(magicText(0)).toBe('None');
		expect(expText(950)).toBe('950');
		expect(expText(15_000)).toBe('15k');
		expect(expText(2_850_000)).toBe('2.9M');
		expect(sortedDrops(DRAGON).map(dropText)).toEqual(['dragon hoard (chest) 40%', 'red dragon scale 5%']);
	});

	it('asks the server once and keeps the list', async () => {
		const f = vi.fn(async (_url: string) => new Response(JSON.stringify({ bosses: ALL })));
		const store = createBossesStore(createBossesClient(f as unknown as typeof fetch));
		await store.load();
		await store.load();
		expect(f).toHaveBeenCalledTimes(1);
		expect(f.mock.calls[0][0]).toBe('/api/bosses');
		expect(store.list?.bosses).toHaveLength(4);
		await store.load(true);
		expect(f).toHaveBeenCalledTimes(2);
	});

	it('keeps the error a failed request gives', async () => {
		const f = vi.fn(async () => new Response('no data loaded', { status: 503 }));
		const store = createBossesStore(createBossesClient(f as unknown as typeof fetch));
		await store.load();
		expect(store.error).toBe('no data loaded');
		expect(store.list).toBeUndefined();
	});
});
