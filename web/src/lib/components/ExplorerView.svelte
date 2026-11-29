<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onDestroy, onMount, untrack } from 'svelte';
	import { api, type Item, type Shop, type Spell, type TableName, type TableTypes } from '$lib/api';
	import ClassRaceBuilder from '$lib/components/ClassRaceBuilder.svelte';
	import { DetailView } from '$lib/components/detail';
	import { compareAction, copyAction, copyActionId, copyPaneText, openHrefFor, roomListOf } from '$lib/components/detail/host';
	import MonsterParty from '$lib/components/MonsterParty.svelte';
	import MonsterStatus from '$lib/components/MonsterStatus.svelte';
	import ProfileModelNotice from '$lib/components/ProfileModelNotice.svelte';
	import ExpTable from '$lib/components/ExpTable.svelte';
	import ShopControls from '$lib/components/ShopControls.svelte';
	import SpellEffect from '$lib/components/SpellEffect.svelte';
	import RowContextMenu from '$lib/components/RowContextMenu.svelte';
	import SplitPane from '$lib/components/SplitPane.svelte';
	import { buildMenu, type ActionId, type MenuList } from '$lib/contextmenu';
	import { vsMob, vsMobOptions } from '$lib/handoff.svelte';
	import { createMenuActions, type MenuTarget } from '$lib/menuactions.svelte';
	import { getCharacterStore, openLastCharacter } from '$lib/character.svelte';
	import { getSettingsStore } from '$lib/settings.svelte';
	import { getCompareStore } from '$lib/compare.svelte';
	import { COMPARE_KINDS, type CompareKind } from '$lib/compare';
	import { paneBody, paneClient, paneKind, type Pane, type RefTarget } from '$lib/detail';
	import { evaluateBody, evaluateClient, hasSortColumn, toColDefs as evalColDefs, type EvalRow, type EvalTable } from '$lib/evaluate';
	import { getGlobalFilterStore } from '$lib/globalfilter.svelte';
	import { getMonsterFilterStore } from '$lib/monsters.svelte';
	import { filterReset, roomsView, shopView } from '$lib/explorer-state.svelte';
	import { dialogs } from '$lib/dialogs.svelte';
	import { chestRows } from '$lib/spelltools';
	import { getDamageStore } from '$lib/monsterdamage.svelte';
	import { damageWho, promptAction, promptId, type DamagePrompt } from '$lib/monsterdamage';
	import { DEFAULT_CONTROLS } from '$lib/monsters';
	import { monsterFilterControls } from '$lib/monsterfilters';
	import {
		buildLookups,
		listRows,
		parseNmr,
		type AnyExplorer,
		type Lookups
	} from '$lib/explorers';
	import { openRoute } from '$lib/routeactions.svelte';
	import { getOptionsStore } from '$lib/options.svelte';
	import { spellBook } from '$lib/spellbook.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Chip } from '$lib/components/ui/chip';
	import { pathForTarget } from '$lib/follow';
	import { toColDefs } from '$lib/grid/columns';
	import DataGrid from '$lib/grid/DataGrid.svelte';
	import { PARAM, formatSorts, parseSorts, readInt, readText, type SortSpec } from '$lib/urlstate';
	import { query } from '$lib/urlstate.svelte';
	import {
		FilterBar,
		UsableBy,
		fromQuery,
		ownParams,
		setValue,
		toQuery,
		type FilterOption,
		type FilterValues
	} from '$lib/components/filter';
	import { AHEAD, listFiltersFor, withAhead } from '$lib/listfilters';

	type Row = TableTypes[TableName];
	let {
		explorer,
		title,
		list
	}: {
		explorer: AnyExplorer;
		title: string;
		/**
		 * The Compare tab's list: show exactly these records in this order (the explorer's rows for them, no
		 * filter), with Remove and Clear in place of "Add to compare".
		 */
		list?: { numbers: number[]; onRemove: (index: number) => void; onClear: () => void };
	} = $props();

	let table = $state.raw<Row[]>();
	let nmr = $state(0);
	let lookups = $state.raw<Lookups>();
	let error = $state<string>();
	// What the list shows is in its address: the quick search, the sort and the selected row. This page's own
	// state leads (the box, the grid and the panel answer the key or click at once) and the address follows a
	// moment later; the address is copied back only when it changes for another reason (Back, Forward, a link
	// to this list), which is when the page is not in the middle of writing it. A Compare list has no address
	// of its own and keeps all three to itself.
	const urlSearch = $derived(list ? '' : readText(page.url.searchParams, PARAM.search));
	let search = $state(untrack(() => urlSearch));
	let searchTimer: ReturnType<typeof setTimeout> | undefined;
	function stopSearchTimer() {
		clearTimeout(searchTimer);
		searchTimer = undefined;
	}
	function typed(text: string) {
		search = text;
		if (list) return;
		// one write when the typing pauses, not one for every letter
		stopSearchTimer();
		searchTimer = setTimeout(() => {
			searchTimer = undefined;
			query.set({ [PARAM.search]: search });
		}, 200);
	}
	// not written on the way out: the text would land in the address of the page that comes next
	onDestroy(stopSearchTimer);
	$effect(() => {
		const q = urlSearch;
		untrack(() => {
			if (!list && searchTimer === undefined && !query.writing && search !== q) search = q;
		});
	});
	// The filter bar's "Clear all". Only a reset made while this list is open counts: the epoch stays above 0 for good,
	// and acting on it at start would wipe the search and sort of an address the user has just come back to.
	const seenReset = untrack(() => filterReset.epoch);
	$effect(() => {
		if (filterReset.epoch === seenReset) return;
		untrack(() => {
			search = '';
			stopSearchTimer();
			if (!list) query.set({ [PARAM.search]: null, [PARAM.sort]: null });
		});
	});
	let shown = $state(0);
	let gridWidth = $state<number>();
	let detailHidden = $state(false);

	// Each table is fetched when its tab first opens (rooms alone is several MB) and cached by the
	// API client, so coming back to a tab is instant.
	const store = getCharacterStore();
	const settings = getSettingsStore();
	const monsterBoxes = getMonsterFilterStore();

	// The list's filter bar. Its values live in the address under each def's `param`, beside `q`, `sort` and
	// `sel`, and follow the same rule as the search: this page's values lead, the address is copied back only
	// when it changed for another reason.
	const spec = $derived(list ? undefined : listFiltersFor(explorer.slug));
	let abilities = $state.raw<FilterOption[]>([]);
	// Names carry their record numbers unless the Settings window hides them, so ask again after a save.
	$effect(() => {
		if (!spec?.abilities) return;
		void settings.current.hide_record_numbers;
		api.abilityList().then(
			(a) => (abilities = a.map((x) => ({ value: String(x.number), label: x.name }))),
			() => {}
		);
	});
	const defs = $derived(spec ? [...spec.defs({ abilities }), ...(spec.usableBy ? [AHEAD] : [])] : []);
	// compared as the address spells them, so the echo of the list's own write changes nothing
	const sameValues = (a: FilterValues, b: FilterValues) =>
		JSON.stringify(toQuery(defs, a)) === JSON.stringify(toQuery(defs, b));
	const urlValues = $derived(fromQuery(defs, (p) => query.params.get(p)));
	let values = $state.raw<FilterValues>(untrack(() => urlValues));
	// The monster boxes are read from the store by the pane and the damage calculation as well as by the list, so
	// every change of the values is written through to it.
	function writeMonsterBoxes(v: FilterValues) {
		if (explorer.slug === 'monsters' && !list) monsterBoxes.applyFilters(monsterFilterControls(v));
	}
	untrack(() => writeMonsterBoxes(values));
	$effect(() => {
		const v = urlValues;
		untrack(() => {
			if (!query.writing && !sameValues(values, v)) {
				values = v;
				writeMonsterBoxes(v);
			}
		});
	});
	function changeValues(next: FilterValues) {
		values = next;
		writeMonsterBoxes(next);
		if (list) return;
		query.set({ ...Object.fromEntries(ownParams(defs).map((p) => [p, null])), ...toQuery(defs, next) });
	}
	const ahead = $derived(spec?.usableBy ? Number(values.ahead ?? 0) : 0);
	onMount(async () => {
		void settings.load();
		void openLastCharacter(store);
		try {
			const info = await api.info();
			nmr = parseNmr(info.version.nmr_version);
			table = await api.table(explorer.table);
			const extra = await Promise.all(
				explorer.needs.map(async (n: TableName) => [n, await api.table(n)] as const)
			);
			lookups = buildLookups(Object.fromEntries(extra), nmr);
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	});

	const computedTab = $derived(explorer.computed);
	const rows = $derived(table && !computedTab ? listRows(explorer, table, { nmr }) : []);
	const columnDefs = $derived(toColDefs(explorer.columns, explorer.defaultSort));
	const slug = $derived(explorer.slug);
	const urlSel = $derived(list ? undefined : readInt(page.url.searchParams, PARAM.selected));
	let picked = $state<number | undefined>(untrack(() => urlSel));
	$effect(() => {
		const n = urlSel;
		untrack(() => {
			if (!query.writing) picked = n;
		});
	});
	function select(n: number) {
		picked = n;
		if (!list) query.set({ [PARAM.selected]: n });
	}
	// A compare list always has a row selected, as MME clicks the first one after a change.
	const selectedId = $derived(
		list && !list.numbers.includes(Number(picked)) ? list.numbers[0] : picked
	);
	const compareKind = $derived(
		(COMPARE_KINDS as readonly string[]).includes(slug) ? (slug as CompareKind) : undefined
	);
	const cmp = getCompareStore();

	// The server builds these lists (MME's columns and cells for the current character). The
	// character store is shared with the Character tab; edits re-fetch after a short pause.
	const bar = getGlobalFilterStore();
	const options = getOptionsStore();
	const damage = getDamageStore();
	// MME clears the calculated monster damage when a character is loaded or pasted
	$effect(() => {
		const token = store.replaceEpoch;
		if (slug === 'monsters' && !list) void damage.characterChanged(token);
	});
	// Where FilterMonsters would ask "calculate the monster damage first?", the list calculates. Plain, not state:
	// only the next prompt reads it. A run that could not start, failed or was cancelled is MME's "No", so the
	// same question is acted on once.
	let tried: string | undefined;
	async function calculateFirst(q: DamagePrompt) {
		// a run is under way: it bumps damage.version when it ends and the list asks again
		if (damage.busy) return;
		if (promptAction(q, tried) === 'calculate') {
			tried = promptId(q);
			const who = damageWho(q.mode, store.doc.name, monsterBoxes.partyNames);
			if (await damage.calculate(store.doc, q.mode, monsterBoxes.controls.party, who)) return;
		}
		await damage.dismiss(q);
	}
	let evaluated = $state.raw<{ tab: string; table: EvalTable }>();
	let evalError = $state<string>();
	const payload = $derived(evaluated && evaluated.tab === computedTab ? evaluated.table : undefined);
	type KeyedRow = EvalRow & { key?: string };
	// A saved list can hold a record twice; the grid needs a distinct id for each row.
	const evalRows = $derived.by((): KeyedRow[] => {
		const rows = payload?.rows ?? [];
		if (!list) return rows;
		const seen = new Map<number, number>();
		return rows.map((r) => {
			const k = seen.get(r.number) ?? 0;
			seen.set(r.number, k + 1);
			return { ...r, key: k === 0 ? String(r.number) : `${r.number}#${k}` };
		});
	});
	// The sort as a string first: the address changes with every selected row, and a new list of sorts each
	// time would rebuild the grid's columns each time.
	const sortText = $derived(list ? '' : readText(page.url.searchParams, PARAM.sort));
	// A Compare list's sort, for as long as the list is on screen. The definitions name every column's sort,
	// so without it each refresh would put the list back in its default order.
	let listSorts = $state.raw<SortSpec[]>([]);
	const sorts = $derived(list ? listSorts : parseSorts(sortText));
	// Counts the header sorts the address could not take, so the columns are applied again (see `sorted`).
	let resort = $state(0);
	const evalDefs = $derived.by(() => {
		void resort;
		if (!payload) return [];
		// a column the list does not have (an old link, a column an option took away) sorts nothing
		const table = payload;
		const known = sorts.filter((s) => hasSortColumn(table, s.col));
		return evalColDefs(payload.columns, known.length ? known : explorer.defaultSort, {
			hideNumbers: settings.current.hide_record_numbers,
			table: payload
		});
	});
	function sorted(s: SortSpec[]) {
		if (list) {
			listSorts = s;
			return;
		}
		const text = formatSorts(s, explorer.defaultSort);
		// The address is what a reload brings back. A sort it cannot say (a fourth column) leaves it as it
		// was, and nothing would then put the grid back to what it says: the list would show one order now
		// and another after a reload.
		if ((text ?? '') === sortText) resort++;
		query.set({ [PARAM.sort]: text });
	}
	$effect(() => {
		const tab = computedTab;
		void monsterBoxes.reachRev;
		// record numbers in the cells follow the Settings window
		void settings.current.hide_record_numbers;
		if (!tab) return;
		// The Monsters list also shows damage by the character's attack choice with the bar off.
		const isMonsters = tab === 'monsters';
		// a calculation or clear changes what the list shows
		if (isMonsters) void damage.version;
		const body = evaluateBody(
			$state.snapshot(store.doc),
			$state.snapshot(bar.filter),
			{
				...(isMonsters
					? { monsters: { ...$state.snapshot(monsterBoxes.controls), ...(list ? {} : { ask_damage: true }) } }
					: {}),
				...(list ? { numbers: $state.snapshot(list.numbers) } : {}),
				...(spec ? spec.options(values) : {}),
				// "Set Weapon/Spell Combat Calc. to Mob" from the monsters' menu
				...vsMobOptions(slug)
			},
			isMonsters,
			ahead
		);
		const ctl = new AbortController();
		const timer = setTimeout(
			async () => {
				try {
					const t = await evaluateClient.evaluate(tab, body, ctl.signal);
					evalError = undefined;
					if (t.prompt) {
						// MME stops here and leaves the list as it was; the calculation (or the dismissal) asks again
						void calculateFirst(t.prompt);
						return;
					}
					evaluated = { tab, table: t };
				} catch (e) {
					if (!ctl.signal.aborted) evalError = e instanceof Error ? e.message : String(e);
				}
			},
			untrack(() => payload) ? 300 : 0
		);
		return () => {
			clearTimeout(timer);
			ctl.abort();
		};
	});

	const total = $derived(computedTab ? evalRows.length : rows.length);
	const selected = $derived.by(() => {
		if (selectedId === undefined) return undefined;
		if (computedTab) return table?.find((r) => String(explorer.rowId(r)) === String(selectedId));
		return rows.find((r) => String(explorer.rowId(r)) === String(selectedId));
	});
	const groups = $derived(selected ? explorer.detail(selected, lookups ?? { nmr }) : []);

	// The record's pane as MME builds it (PullItemDetail and friends) for the current character and
	// global filter. Shop prices follow the charm box; edits re-fetch after a short pause.
	const kind = $derived(paneKind(slug));
	const isShops = $derived(slug === 'shops');
	let pane = $state.raw<Pane>();
	let paneError = $state<string>();
	// whether the body last sent carried a character: the view marks requirements met or unmet only then
	let paneHasCharacter = $state(false);
	$effect(() => {
		const k = kind;
		void monsterBoxes.reachRev;
		void settings.current.hide_record_numbers;
		const id = selectedId === undefined ? undefined : Number(selectedId);
		if (!k || id === undefined) {
			pane = undefined;
			return;
		}
		if (k === 'monsters') void damage.version;
		const showSell = isShops && shopView.selling;
		const charm = isShops ? (shopView.buying || shopView.selling ? shopView.charm : 0) : undefined;
		const body = paneBody($state.snapshot(store.doc), $state.snapshot(bar.filter), {
			charm,
			showSell,
			shopsFirst: k === 'items' && settings.current.shops_first,
			options: k === 'monsters' ? { monsters: $state.snapshot(monsterBoxes.controls) } : undefined,
			keepCharacter: k === 'monsters'
		});
		paneHasCharacter = body.character !== undefined;
		const ctl = new AbortController();
		const timer = setTimeout(
			async () => {
				try {
					const p = await paneClient.pane(k, id, body, ctl.signal);
					pane = p;
					paneError = undefined;
				} catch (e) {
					if (!ctl.signal.aborted) paneError = e instanceof Error ? e.message : String(e);
				}
			},
			untrack(() => pane) ? 150 : 0
		);
		return () => {
			clearTimeout(timer);
			ctl.abort();
		};
	});
	// A pane for another record would flash while the new one loads.
	const livePane = $derived(pane && pane.kind === kind && pane.number === Number(selectedId) ? pane : undefined);

	// ---- the right-click menu (PopUp*Menu) ----
	const menuActions = createMenuActions();
	let ctx = $state.raw<MenuTarget>();
	const LIST_OF: Record<string, [MenuList, MenuList]> = {
		weapons: ['weapons', 'weaponCompare'],
		armour: ['armour', 'armourCompare'],
		spells: ['spells', 'spellCompare'],
		monsters: ['monsters', 'monsterCompare'],
		shops: ['shops', 'shops'],
		items: ['otherItems', 'otherItems'],
		races: ['races', 'races'],
		classes: ['classes', 'classes']
	};
	const LOC_OF: Record<string, [MenuList, MenuList]> = {
		weapons: ['weaponLoc', 'weaponCompareLoc'],
		armour: ['armourLoc', 'armourCompareLoc'],
		spells: ['spellLoc', 'spellCompareLoc'],
		shops: ['shopLoc', 'shopLoc'],
		items: ['otherItemLoc', 'otherItemLoc'],
		monsters: ['monsterDetail', 'monsterCompareLoc']
	};
	const pick = (m: Record<string, [MenuList, MenuList]>) => m[slug]?.[list ? 1 : 0];
	const val = (t: string | undefined) => Number.parseFloat(t ?? '') || 0;

	function rowTarget(row: EvalRow): MenuTarget | undefined {
		const l = pick(LIST_OF);
		if (!l) return undefined;
		const cells = row.cells.map((c) => c.text);
		return {
			list: l,
			number: row.number,
			columns: payload?.columns.map((c) => c.header),
			cells,
			shop: isShops ? { charm: shopView.buying || shopView.selling ? shopView.charm : 0, showSell: shopView.selling } : undefined,
			lairStats: slug === 'monsters' && nmr >= 1.83 && monsterBoxes.controls.lair && val(cells[2]) === 0 && val(cells[12]) > 0
		};
	}
	function rowMenu(row: EvalRow) {
		ctx = rowTarget(row);
	}

	function paneMenu(e: { part: 'line' | 'shopLine' | 'ref'; index: number }) {
		const p = livePane;
		if (!p) return;
		const base = { columns: undefined, number: 0 };
		if (e.part === 'ref') {
			const r = p.references[e.index];
			const l = pick(LOC_OF);
			if (!r || !l) return;
			ctx = {
				...base,
				list: l,
				number: r.target?.table === 'items' ? r.target.number : 0,
				columns: ['Where', ...r.cells.map(() => 'What')],
				cells: [r.text, ...r.cells.map((c) => c.text)]
			};
		} else if (e.part === 'line') {
			const ln = p.lines?.[e.index];
			if (!ln) return;
			ctx = {
				...base,
				list: list ? 'monsterCompareLoc' : 'monsterDetail',
				number: Number(selectedId),
				cells: [ln.label, ...ln.cells.map((c) => c.text)],
				lines: p.lines?.map((x) => ({ text: x.label, subs: x.cells.map((c) => c.text) })),
				line: ln.target ? { kind: ln.target.table === 'rooms' ? 'room' : ln.target.table.replace(/s$/, ''), number: ln.target.number, tag: ln.cells[0]?.tag } : undefined
			};
		} else {
			const stock = (selected as Shop | undefined)?.stock?.filter((x) => x.item !== 0) ?? [];
			const row = p.rows.filter((x) => x.kind === 'shop_line')[e.index];
			const slot = stock[e.index];
			if (!row) return;
			ctx = {
				...base,
				list: 'shopDetail',
				number: slot?.item ?? 0,
				columns: ['#', 'Name', 'Max', 'Regen', 'Cost'],
				cells: [String(slot?.item ?? ''), row.label, String(slot?.max ?? ''), '', row.value]
			};
		}
	}

	const menuItems = $derived(ctx ? buildMenu({ list: ctx.list, lairStats: ctx.lairStats, autoCalcDamage: true }) : []);

	async function runFor(t: MenuTarget, id: ActionId) {
		const p = livePane;
		// the pane belongs to the selected record: use it when it is the row's
		const mine = p && t.number === p.number && t.list === (pick(LIST_OF) ?? t.list);
		const full: MenuTarget = mine
			? {
					...t,
					detail: t.detail ?? p.text,
					references: p.references.map((r) => ({ text: r.text, subs: r.cells.map((c) => c.text) })),
					lines: t.lines ?? p.lines?.map((x) => ({ text: x.label, subs: x.cells.map((c) => c.text) }))
				}
			: t;
		return menuActions.run(id, full);
	}
	async function runMenu(id: ActionId) {
		const t = ctx;
		if (!t) return undefined;
		return runFor(t, id);
	}
	// The action row's "Copy details" is the list menu's copy of the selected row, so the two copy the same
	// text; a record with no row of a server-built list copies the pane's MME text.
	async function copySelected() {
		const row = evalRows.find((r) => r.number === Number(selectedId));
		const target = row ? rowTarget(row) : undefined;
		if (target) return runFor(target, copyActionId(target.list));
		return copyPaneText(livePane?.text ?? '');
	}
	const hostActions = $derived.by(() => {
		const out = [copyAction(copySelected)];
		const n = Number(selectedId);
		if (compareKind && !list && n > 0) {
			const k = compareKind;
			out.push(compareAction(cmp.has(k, n), () => menuActions.addToCompare(k, n)));
		}
		return out;
	});
	const vsNote = $derived(
		slug === 'weapons' ? vsMob.weapons : slug === 'spells' ? vsMob.spells : undefined
	);

	// A target with an address is a real link; this is a list of rooms (GotoLocation -> ShowRoomCmdRoomList,
	// captioned from the reference row) or a target the server gave no section.
	async function followUnlinked(t: RefTarget, from?: { label: string; chance: string }) {
		const rooms = roomListOf(t, from);
		if (rooms) {
			roomsView.list = rooms;
			void goto('/rooms');
			return;
		}
		const to = await pathForTarget(t);
		if (to) void goto(to);
	}
	// The Items tab's chest button (cmdSundryChests): enabled for a container; the contents list opens as a dialog.
	const isChest = $derived(slug === 'items' && !list && selected !== undefined && (selected as Item).item_type === 8);
	async function chests() {
		const n = Number(selectedId);
		const out = await api.itemChest(n);
		if (out.message) chestNote = out.message;
		else if (out.rows.length === 0) chestNote = 'Nothing.';
		else {
			chestNote = '';
			dialogs.showResults({
				title: `Chest contents: ${(selected as Item).name} (${n})`,
				columns: ['Chance', 'Item'],
				rows: chestRows(out)
			});
		}
	}
	let chestNote = $state('');
	$effect(() => {
		void selectedId;
		chestNote = '';
	});
	const facetCounts = $derived(
		Object.fromEntries(Object.entries(spec?.facets ?? {}).map(([id, key]) => [id, payload?.facets?.[key]]))
	);
	const shopNote = $derived(
		!isShops || !livePane?.charm_label ? '' : livePane.charm_label
	);
</script>

<div class="flex h-full min-h-0 flex-col gap-2">
	<FilterBar
		{title}
		{shown}
		{total}
		ready={!!table && (!computedTab || !!payload)}
		{search}
		onsearch={typed}
		{defs}
		{values}
		counts={facetCounts}
		onchange={changeValues}
		onclear={() => filterReset.epoch++}
	>
		{#snippet lead()}
			{#if spec?.usableBy}
				<UsableBy {ahead} onahead={(n) => changeValues(withAhead(defs, values, n))} />
			{/if}
			{#if slug === 'monsters' && !list}
				<div role="group" aria-label="List by" class="flex items-center gap-1.5">
					<Chip data-testid="mf-mob" pressed={values.lair !== true} onclick={() => changeValues(setValue(defs, values, 'lair', false))}>
						By monster
					</Chip>
					<Chip data-testid="mf-lair" pressed={values.lair === true} onclick={() => changeValues(setValue(defs, values, 'lair', true))}>
						By lair
					</Chip>
				</div>
				{#if values.lair === true}
					<!-- the default is MME's "no limit": as a filter that is no value at all -->
					<MonsterParty
						ondamage={(n) =>
							changeValues(setValue(defs, values, 'damage', String(n) === DEFAULT_CONTROLS.damage ? null : n))}
					/>
				{/if}
			{/if}
		{/snippet}
		{#snippet actions()}
			<button
				type="button"
				class="bg-background border-input hover:bg-accent h-8 rounded-md border px-3 text-sm"
				aria-pressed={!detailHidden}
				data-testid="toggle-detail"
				onclick={() => (detailHidden = !detailHidden)}
			>
				{detailHidden ? 'Show details' : 'Hide details'}
			</button>
			{#if list}
				<button
					type="button"
					class="bg-background border-input hover:bg-accent h-8 rounded-md border px-3 text-sm disabled:opacity-50"
					disabled={selectedId === undefined}
					data-testid="compare-remove"
					onclick={() => {
						const at = list.numbers.indexOf(Number(selectedId));
						if (at >= 0) list.onRemove(at);
					}}
				>
					Remove
				</button>
				<button
					type="button"
					class="bg-background border-input hover:bg-accent h-8 rounded-md border px-3 text-sm"
					data-testid="compare-clear"
					onclick={() => {
						// cmdCompareClear_Click asks "Are you sure?" with No as the default
						if (confirm(`Clear the saved ${title.toLowerCase()} list?`)) list.onClear();
					}}
				>
					Clear
				</button>
			{/if}
			{#if isChest}
				<button
					type="button"
					class="bg-background border-input hover:bg-accent h-8 rounded-md border px-3 text-sm"
					data-testid="chests"
					onclick={chests}
				>
					Chests
				</button>
				{#if chestNote}<span class="text-muted-foreground text-sm" role="status" data-testid="chest-note">{chestNote}</span>{/if}
			{/if}
			{#if slug === 'spells' && !list}
				<Button variant="outline" size="sm" onclick={() => spellBook.show()} data-testid="spell-book-open">Spell book</Button>
			{/if}
			{#if explorer.pending.length}
				<span class="text-muted-foreground text-xs" data-testid="pending">
					Needs a character, coming later: {explorer.pending.join(', ')}
				</span>
			{/if}
		{/snippet}
		{#if slug === 'monsters' && !list}
			<ProfileModelNotice />
			<MonsterStatus />
		{/if}
	</FilterBar>

	{#if vsNote}
		<div class="bg-card flex items-center gap-2 rounded-md border px-3 py-1 text-sm" data-testid="vs-mob">
			<span>
				Calculated against {vsNote.name}{slug === 'weapons' ? ` (AC ${vsNote.ac}, DR ${vsNote.dr}, dodge ${vsNote.dodge})` : ` (MR ${vsNote.mr})`}
			</span>
			<button
				type="button"
				class="border-input hover:bg-accent h-6 rounded-md border px-2 text-xs"
				data-testid="vs-mob-clear"
				onclick={() => (slug === 'weapons' ? vsMob.setWeapons(undefined) : vsMob.setSpells(undefined))}>Clear</button
			>
		</div>
	{/if}

	<div class="relative min-h-0 flex-1">
		{#if error}
			<p class="text-destructive" role="alert">Could not load {title.toLowerCase()}: {error}</p>
		{:else if evalError && !payload}
			<p class="text-destructive" role="alert">Could not build {title.toLowerCase()}: {evalError}</p>
		{:else if !table || (computedTab && !payload)}
			<p class="text-muted-foreground" data-testid="loading">Loading {title.toLowerCase()}...</p>
		{:else}
			<RowContextMenu items={menuItems} onAction={runMenu} onBefore={() => (ctx = undefined)}>
			<SplitPane storageKey="touchstone.split.{slug}" autoWidth={gridWidth} bind:collapsed={detailHidden}>
				{#snippet left()}
					{#if computedTab}
						<DataGrid
							rows={evalRows}
							columnDefs={evalDefs}
							getRowId={(r: KeyedRow) => r.key ?? String(r.number)}
							selectedId={selectedId === undefined ? undefined : String(selectedId)}
							quickFilter={search}
							storageKey={list ? `compare-${slug}` : slug}
							onSelect={(r: EvalRow) => select(r.number)}
							onSort={sorted}
							onRowContext={(r: EvalRow) => rowMenu(r)}
							onCount={(n) => (shown = n)}
							onWidth={(w) => (gridWidth = w)}
						/>
					{:else}
					<DataGrid
						{rows}
						{columnDefs}
						getRowId={(r) => String(explorer.rowId(r))}
						selectedId={selectedId === undefined ? undefined : String(selectedId)}
						quickFilter={search}
						storageKey={slug}
						onSelect={(r) => select(Number(explorer.rowId(r)))}
						onCount={(n) => (shown = n)}
						onWidth={(w) => (gridWidth = w)}
					/>
					{/if}
				{/snippet}
				{#snippet right()}
					{#if selected && kind}
						<DetailView
							{kind}
							{slug}
							number={Number(selectedId)}
							pane={livePane}
							error={paneError}
							title={groups[0]?.title}
							mode="panel"
							hideNumbers={settings.current.hide_record_numbers}
							hasCharacter={paneHasCharacter}
							openHref={openHrefFor(page.url.pathname, slug, Number(selectedId))}
							extraActions={hostActions}
							onLink={(t, from) => void followUnlinked(t, from)}
							onMenu={paneMenu}
							onRoute={slug === 'monsters' ? (alt) => void openRoute({ monster: Number(selectedId), alt }) : undefined}
							onReachCompute={slug === 'monsters' ? () => void options.reachRow() : undefined}
						>
							{#snippet before()}
								{#if isShops}<ShopControls note={shopNote} />{/if}
							{/snippet}
							{#if slug === 'spells'}
								{#key selectedId}
									<SpellEffect number={Number(explorer.rowId(selected))} reqLevel={(selected as Spell).req_level} />
								{/key}
							{:else if slug === 'races' || slug === 'classes'}
								<ClassRaceBuilder kind={slug === 'races' ? 'race' : 'class'} number={Number(explorer.rowId(selected))} />
								<ExpTable kind={slug === 'races' ? 'race' : 'class'} number={Number(explorer.rowId(selected))} />
							{/if}
						</DetailView>
					{:else}
						<div class="text-muted-foreground bg-card h-full rounded-md border p-3 text-[13px]">
							Select a record to see its details.
						</div>
					{/if}
				{/snippet}
			</SplitPane>
			</RowContextMenu>
		{/if}
	</div>
</div>
