import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import RoomPanel from './components/rooms/RoomPanel.svelte';
import {
	DEFAULT_ROOM_OPTIONS,
	RoomHistory,
	createRoomsClient,
	exitSearchReady,
	groupRefs,
	illuminationOf,
	isRoomList,
	parseRoomKey,
	roomQuery,
	type RoomInfo,
	type RoomRefRow
} from './rooms';

describe('room keys', () => {
	it('parses map/room and nothing else', () => {
		expect(parseRoomKey('17/278')).toEqual({ map: 17, room: 278 });
		expect(parseRoomKey(' 1 / 2 ')).toEqual({ map: 1, room: 2 });
		expect(parseRoomKey('17')).toBeUndefined();
		expect(parseRoomKey('17/278|17/3')).toBeUndefined();
		expect(parseRoomKey('1230@4')).toBeUndefined();
	});
	it('tells a list of rooms from one room', () => {
		expect(isRoomList('17/278|17/2073-2096')).toBe(true);
		expect(isRoomList('17/2073-2096')).toBe(true);
		expect(isRoomList('17/278')).toBe(false);
	});
});

describe('requests', () => {
	it('sends only the boxes that are set', () => {
		expect(roomQuery(DEFAULT_ROOM_OPTIONS)).toBe('');
		expect(roomQuery({ ...DEFAULT_ROOM_OPTIONS, hideNpc: true, allExits: true, illu: -20.7 })).toBe(
			'?hide_npc=true&all_exits=true&illu=-20'
		);
	});
	it('asks the finders the way the server reads them', async () => {
		const calls: [string, RequestInit | undefined][] = [];
		const client = createRoomsClient(async (url, init) => {
			calls.push([String(url), init]);
			return new Response(JSON.stringify({ rows: [] }), { status: 200 });
		});
		await client.room(1, 2, { ...DEFAULT_ROOM_OPTIONS, hideNpc: true });
		await client.findText('dirt path', 50);
		await client.findExits('Stone Tunnel', true, ['N', 'S']);
		await client.cmdRooms('1/2|1/3', 'Room cmd "x": a', '3%');
		expect(calls[0][0]).toBe('/api/rooms/1/2?hide_npc=true');
		expect(calls[1][0]).toBe('/api/rooms/find-text?q=dirt+path&limit=50');
		expect(JSON.parse(String(calls[2][1]?.body))).toEqual({ name: 'Stone Tunnel', exact: true, exits: ['N', 'S'] });
		expect(JSON.parse(String(calls[3][1]?.body))).toEqual({
			list: '1/2|1/3',
			row_text: 'Room cmd "x": a',
			percent: '3%'
		});
	});
	it('reports the server reason', async () => {
		const client = createRoomsClient(async () => new Response('limit must be between 1 and 1000', { status: 400 }));
		await expect(client.findText('a', 0)).rejects.toMatchObject({ status: 400, message: 'limit must be between 1 and 1000' });
	});
	it('applies the finder window rules', () => {
		expect(exitSearchReady('ab', ['N'])).toBe(false);
		expect(exitSearchReady(' abc ', [])).toBe(false);
		expect(exitSearchReady(' abc ', ['N'])).toBe(true);
	});
});

describe('Go Back history', () => {
	it('walks back through the rooms visited, newest first', () => {
		const h = new RoomHistory();
		h.visit(1, 1);
		h.visit(1, 2);
		h.visit(1, 3);
		expect(h.back()).toEqual({ map: 1, room: 2 });
		expect(h.back()).toEqual({ map: 1, room: 1 });
	});
	it('wraps to the second slot when the list runs out', () => {
		const h = new RoomHistory();
		h.visit(1, 1);
		h.visit(1, 2);
		expect(h.back()).toEqual({ map: 1, room: 1 });
		// slot 2 is empty: back to slot 1
		expect(h.back()).toEqual({ map: 1, room: 1 });
	});
	it('does not record the same room twice in a row, and going back records nothing', () => {
		const h = new RoomHistory();
		h.visit(1, 1);
		h.visit(1, 1);
		h.visit(2, 5);
		expect(h.back()).toEqual({ map: 1, room: 1 });
		h.visit(2, 5); // a new jump starts again from the newest
		expect(h.back()).toEqual({ map: 1, room: 1 });
	});
	it('has nothing to go back to at first', () => {
		expect(new RoomHistory().back()).toBeUndefined();
		const h = new RoomHistory();
		h.visit(3, 4);
		expect(h.back()).toBeUndefined();
	});
	it('keeps 21 rooms', () => {
		const h = new RoomHistory();
		for (let r = 1; r <= 30; r++) h.visit(1, r);
		const seen: number[] = [];
		for (let k = 0; k < 20; k++) seen.push(h.back()!.room);
		expect(seen).toEqual(Array.from({ length: 20 }, (_, k) => 29 - k));
		expect(h.back()).toEqual({ map: 1, room: 29 }); // past the last slot: wraps to the second
	});
});

describe('reference groups', () => {
	const row = (text: string, group?: RoomRefRow['group']): RoomRefRow => ({ text, tag: '', target: null, group });
	it("groups a room's references in a fixed order", () => {
		const out = groupRefs([
			row('Room: B', 'rooms'),
			row('Item: sword', 'items'),
			row('mystery'),
			row('Monster: a', 'monsters'),
			row('Item: axe', 'items'),
			row('Room: A', 'rooms')
		]);
		expect(out.map((g) => g.group)).toEqual(['monsters', 'items', 'rooms', 'other']);
		expect(out[1].rows.map((r) => r.text)).toEqual(['Item: sword', 'Item: axe']);
		expect(out[2].rows.map((r) => r.text)).toEqual(['Room: B', 'Room: A']);
		expect(out[3].rows[0].text).toBe('mystery');
		expect(groupRefs([])).toEqual([]);
	});
});

describe('illumination', () => {
	it('reads the illumination off the sheet', () => {
		const stats = (v: string) => Array.from({ length: 24 }, (_, i) => (i === 23 ? v : ''));
		expect(illuminationOf(stats('25'))).toBe(25);
		expect(illuminationOf(stats('-10 (dark)'))).toBe(-10);
		expect(illuminationOf(stats(''))).toBe(0);
		expect(illuminationOf(undefined)).toBe(0);
	});
});

describe('RoomPanel', () => {
	// An invented room: no row here is MME data.
	const info = (over: Partial<RoomInfo> = {}): RoomInfo => ({
		found: true,
		map: 3,
		room: 40,
		name: 'Gate house',
		title: 'Rooms -- Gate house (3/40)',
		light: -25,
		refs_header: '',
		refs: [],
		exits: [],
		tooltip: 'Gate house (3/40)',
		message: null,
		errors: [],
		...over
	});
	const html = (i: RoomInfo) =>
		render(RoomPanel, {
			props: { info: i, options: { hideNpc: false, hideLairs: false, hideCmds: false }, onOpen: () => {}, onFollow: () => {} }
		}).body;
	/** The markup of one group's section, up to the next section. */
	const section = (out: string, group: string) => out.split(`data-testid="room-refs-${group}"`)[1]?.split('<section')[0] ?? '';

	it('links a row by what its target opens and shows the label', () => {
		const out = html(
			info({
				refs: [
					{ text: 'Monster: gate guard', label: 'gate guard', group: 'monsters', tag: '7', target: { table: 'monsters', number: 7, section: 'monsters' } },
					{ text: 'Teleport: pull lever', label: 'Teleport: pull lever', group: 'rooms', tag: '3/41', target: { table: 'rooms', number: 0, key: '3/41', section: 'rooms' } },
					{ text: 'Room: cellars', label: 'Room: cellars', group: 'rooms', tag: '3/50|3/60-62', target: { table: 'rooms', number: 0, key: '3/50|3/60-62', section: 'rooms' } },
					{ text: 'Commands: pull lever', label: 'Commands: pull lever', group: 'commands', tag: '', target: null }
				]
			})
		);
		const monsters = section(out, 'monsters');
		expect(monsters).toContain('href="/monsters/7"');
		expect(monsters).toContain('gate guard');
		expect(monsters).not.toContain('Monster: gate guard');
		// a move inside the page and a list of rooms have no address of their own: buttons, not anchors
		const rooms = section(out, 'rooms');
		expect(rooms).toContain('Teleport: pull lever');
		expect(rooms).toContain('Room: cellars');
		expect(rooms).not.toContain('<a ');
		expect(rooms.split('<button').length - 1).toBe(2);
		const commands = section(out, 'commands');
		expect(commands).toContain('Commands: pull lever');
		expect(commands).not.toMatch(/<a |<button/);
		// the summary text is copied, never printed
		expect(out).not.toContain('Gate house (3/40)');
		expect(out).toContain('3/40');
	});

	it('says so when a room has no exits and nothing listed', () => {
		const out = html(info());
		expect(out).toContain('No exits.');
		expect(out).toContain('Nothing is listed for this room.');
		expect(out).not.toContain('room-refs-');
	});

	it('opens an exit with a room and prints an action exit as text', () => {
		const out = html(
			info({
				exits: [
					{ dir: 'N', text: 'Courtyard (3/41)', kind: 'normal', map: 3, room: 41, exit_type: '', name: 'Courtyard' },
					{ dir: 'D', text: 'pull the ring', kind: 'action', map: 0, room: 0, exit_type: '', name: null }
				]
			})
		);
		const exits = out.split('data-testid="exits"')[1].split('</table>')[0];
		expect(exits.split('<button').length - 1).toBe(1);
		expect(exits).toContain('Courtyard (3/41)');
		expect(exits).toContain('pull the ring');
		const tile = out.split('data-testid="tile-exits"')[1].split('data-testid=')[0];
		expect(tile).toMatch(/>\s*2\s*</);
	});
});
