<script lang="ts">
	// Rooms and map: a room by map and room number, the room name finder, the rooms-with-these-exits finder, the
	// room as a structured panel, and its map beside it.
	import { EmptyState, ErrorState } from '$lib/components/state';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onDestroy, onMount, untrack } from 'svelte';
	import type { ColDef } from 'ag-grid-community';
	import { getCharacterStore } from '$lib/character.svelte';
	import type { RefTarget } from '$lib/detail';
	import { roomsView } from '$lib/explorer-state.svelte';
	import { pathForTarget } from '$lib/follow';
	import { roomPath } from '$lib/recordurl';
	import { getSettingsStore } from '$lib/settings.svelte';
	import DataGrid from '$lib/grid/DataGrid.svelte';
	import {
		DEFAULT_ROOM_OPTIONS,
		exitSearchReady,
		illuminationOf,
		isRoomList,
		parseRoomKey,
		roomsClient,
		rowRoom,
		type ExitDir,
		type RoomInfo,
		type RoomRefRow
	} from '$lib/rooms';
	import { roomsMemory } from './rooms-memory.svelte';
	import { openRoute } from '$lib/routeactions.svelte';
	import MapView from './map/MapView.svelte';
	import RoomFinder from './rooms/RoomFinder.svelte';
	import RoomPanel from './rooms/RoomPanel.svelte';

	/** The room the address names (`/rooms/<map>/<room>`); neither is set on `/rooms`. */
	let { map, room }: { map?: number; room?: number } = $props();

	const settings = getSettingsStore();
	const mem = roomsMemory;
	/**
	 * What the page starts with. The address wins over the remembered room: starting from the remembered one
	 * would let the options effect below reopen it on mount and rewrite the address that was asked for.
	 */
	function starting(): { mapText: string; roomText: string; info: RoomInfo | undefined } {
		if (map === undefined || room === undefined || (mem.info && mem.info.map === map && mem.info.room === room)) {
			return { mapText: mem.mapText, roomText: mem.roomText, info: mem.info };
		}
		return { mapText: String(map), roomText: String(room), info: undefined };
	}
	// read once: the effect on the props below follows a later change of address
	const first = untrack(starting);
	let mapText = $state(first.mapText);
	let roomText = $state(first.roomText);
	let info = $state.raw<RoomInfo | undefined>(first.info);
	let error = $state<string>();
	let results = $state.raw<{ caption: string; rows: RoomRefRow[] } | undefined>(mem.results);
	let notice = $state<string>();
	let options = $state({
		hideNpc: mem.options.hideNpc ?? DEFAULT_ROOM_OPTIONS.hideNpc,
		hideLairs: mem.options.hideLairs ?? DEFAULT_ROOM_OPTIONS.hideLairs,
		hideCmds: mem.options.hideCmds ?? DEFAULT_ROOM_OPTIONS.hideCmds
	});
	// MME reads the Illuminate line of the sheet for the room text; the active character's is the same figure
	const character = getCharacterStore();
	const illu = $derived(illuminationOf(character.evaluated?.stats));
	let ticket = 0;
	let busy = $state(false);

	const fail = (e: unknown) => (error = e instanceof Error ? e.message : String(e));

	/** `MapStartMapping`: show the room; `record` is false for Go Back. */
	async function open(map: number, room: number, record = true) {
		const mine = ++ticket;
		busy = true;
		try {
			const r = await roomsClient.room(map, room, { ...options, allExits: false, illu });
			if (mine !== ticket) return;
			error = undefined;
			if (!r.found) {
				notice = r.message ?? `Room ${map}/${room} was not found.`;
				return;
			}
			notice = undefined;
			info = r;
			mapText = String(map);
			roomText = String(room);
			if (record) mem.history.visit(map, room);
			remember();
			showAddress(map, room);
		} catch (e) {
			if (mine === ticket) fail(e);
		} finally {
			if (mine === ticket) busy = false;
		}
	}

	/** Walking from room to room rewrites the address in place: one history entry for the Rooms page, not one per room. */
	function showAddress(m: number, r: number) {
		// an answer that arrives after the page was left must not pull the browser back to Rooms
		if (gone) return;
		const to = roomPath(m, r);
		if (page.url.pathname !== to) void goto(to, { replaceState: true, keepFocus: true, noScroll: true });
	}
	let gone = false;
	onDestroy(() => {
		gone = true;
	});

	function remember() {
		mem.mapText = mapText;
		mem.roomText = roomText;
		mem.info = info;
		mem.results = results;
		mem.options = { ...options };
	}

	function go() {
		const m = Number(mapText.trim());
		const r = Number(roomText.trim());
		if (!Number.isInteger(m) || !Number.isInteger(r) || m < 1 || r < 1) {
			error = 'Enter a map number and a room number.';
			return;
		}
		void open(m, r);
	}

	/** `cmdRoomsButtons_Click` case 6 (`ShowRoomRoute`): the route to the shown room, listed in a dialog whose rows open their rooms. */
	async function routeToRoom() {
		if (!info) return;
		busy = true;
		try {
			await openRoute({ map: info.map, room: info.room }, (m, r) => void open(m, r));
		} finally {
			busy = false;
		}
	}

	function back() {
		const to = mem.history.back();
		if (to) void open(to.map, to.room, false);
	}

	async function findText(q: string) {
		if (!q) return;
		busy = true;
		try {
			const r = await roomsClient.findText(q, 100);
			error = undefined;
			notice = r.message ?? undefined;
			if (r.matches.length) {
				const rows = r.matches.map((m) => ({
					text: `Room: ${m.name || '(no name)'} (${m.map}/${m.room})`,
					tag: `${m.map}/${m.room}`,
					target: null
				}));
				results = {
					caption:
						`Rooms with "${q}" in the name` + (r.truncated ? `, first ${r.matches.length}` : `, ${r.matches.length}`) + ':',
					rows
				};
				// Find jumps to the first hit
				void open(r.matches[0].map, r.matches[0].room);
			} else results = undefined;
			remember();
		} catch (e) {
			fail(e);
		} finally {
			busy = false;
		}
	}

	async function findExits(exitName: string, exact: boolean, dirs: ExitDir[]) {
		if (!exitSearchReady(exitName, dirs)) {
			notice = 'Enter at least three letters of the room name and pick at least one exit.';
			return;
		}
		busy = true;
		try {
			const r = await roomsClient.findExits(exitName, exact, dirs);
			error = undefined;
			notice = r.messages.length ? r.messages.join(' ') : undefined;
			results = r.rows.length ? { caption: r.caption, rows: r.rows } : undefined;
			remember();
		} catch (e) {
			fail(e);
		} finally {
			busy = false;
		}
	}

	async function showList(list: { key: string; rowText: string; percent: string }) {
		busy = true;
		try {
			const r = await roomsClient.cmdRooms(list.key, list.rowText, list.percent);
			error = undefined;
			notice = undefined;
			results = { caption: r.caption, rows: r.rows };
			remember();
		} catch (e) {
			fail(e);
		} finally {
			busy = false;
		}
	}

	// Rows elsewhere that lead here (GotoLocation): a room, or the rooms behind a room command.
	onMount(() => {
		const list = roomsView.list;
		if (list) {
			roomsView.list = undefined;
			void showList(list);
			return;
		}
		// `/rooms` with a room still shown from an earlier visit: the address says which
		if (map === undefined && room === undefined && info) showAddress(info.map, info.room);
	});

	// The address names a room: show it. Only the two props are dependencies; the comparison with the room
	// shown is untracked, or this would run again each time `open()` sets `info` and pull the page back to an
	// address that has not caught up yet.
	$effect(() => {
		const m = map;
		const r = room;
		untrack(() => {
			if (m !== undefined && r !== undefined && !(info && info.map === m && info.room === r)) void open(m, r);
		});
	});

	// Options change what the server writes: ask again for the shown room.
	$effect(() => {
		// the hide_record_numbers setting is read by the server on every request, so a change asks again too
		void [settings.current.hide_record_numbers, options.hideNpc, options.hideLairs, options.hideCmds, illu];
		untrack(() => {
			if (info) void open(info.map, info.room, false);
			else remember();
		});
	});

	async function follow(t: RefTarget, row: string) {
		if (t.table === 'rooms' && t.key) {
			// a room command's rooms open as the results list, captioned from the row as MME's GotoLocation does
			if (isRoomList(t.key)) {
				void showList({ key: t.key, rowText: row, percent: '' });
				return;
			}
			const k = parseRoomKey(t.key);
			if (k) void open(k.map, k.room);
			return;
		}
		const to = await pathForTarget(t);
		if (to) void goto(to);
	}

	function pickRow(r: RoomRefRow) {
		const k = rowRoom(r);
		if (k) void open(k.map, k.room);
	}

	const resultCols: ColDef<RoomRefRow>[] = [{ colId: 'text', headerName: 'Result', field: 'text', flex: 1 }];
</script>

<div class="grid h-full min-h-0 gap-3 lg:grid-cols-[minmax(340px,5fr)_7fr]" data-testid="rooms-tab">
	<div class="flex min-h-0 flex-col gap-3 overflow-auto">
		<RoomFinder
			bind:mapText
			bind:roomText
			{busy}
			hasRoom={!!info}
			onGo={go}
			onBack={back}
			onRoute={() => void routeToRoom()}
			onFindName={(q) => void findText(q)}
			onFindExits={(n, e, d) => void findExits(n, e, d)}
		/>

		{#if error}<ErrorState inline {error} />{/if}
		{#if notice}<p class="text-muted-foreground text-sm" data-testid="notice">{notice}</p>{/if}
		{#if results}
			<div class="flex min-h-48 flex-1 flex-col gap-1" data-testid="results">
				<h3 class="text-sm font-medium">{results.caption}</h3>
				<div class="min-h-0 flex-1">
					<DataGrid
						rows={results.rows}
						columnDefs={resultCols}
						getRowId={(r: RoomRefRow) => r.tag + r.text}
						selectedId={undefined}
						storageKey="rooms-results"
						rowState={(r: RoomRefRow) => (rowRoom(r) ? undefined : 'muted')}
						onSelect={pickRow}
					/>
				</div>
			</div>
		{/if}

		{#if info}
			<RoomPanel {info} bind:options onOpen={(m, r) => void open(m, r)} onFollow={(t, row) => void follow(t, row)} />
		{:else}
			<div class="bg-card rounded-md border"><EmptyState size="sm" pose="none" testid="room-empty" title="No room open" text="Enter a map and room number, or find a room by its name, to see its details." /></div>
		{/if}
	</div>

	<div class="flex min-h-0 flex-col gap-3 overflow-auto">
		<div class="bg-card shrink-0 rounded-md border p-3" data-testid="map-panel">
			<MapView variant="tab" start={info ? { map: info.map, room: info.room } : undefined} onNavigate={(at) => void open(at.map, at.room)} />
		</div>
	</div>
</div>
