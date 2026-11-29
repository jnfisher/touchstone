<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onDestroy, onMount, untrack } from 'svelte';
	import { api, type TableName, type TableTypes } from '$lib/api';
	import { DetailView } from '$lib/components/detail';
	import { clipLines, compareAction, copyAction, copyActionId, copyPaneText, openHrefFor, roomListOf } from '$lib/components/detail/host';
	import MonsterParty from '$lib/components/MonsterParty.svelte';
	import MonsterStatus from '$lib/components/MonsterStatus.svelte';
	import ProfileModelNotice from '$lib/components/ProfileModelNotice.svelte';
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
	import { characterCharm, effectiveCharm } from '$lib/shopdetail';
	import { getDamageStore } from '$lib/monsterdamage.svelte';
	import { damageWho, promptAction, promptId, triedAfter, type DamagePrompt } from '$lib/monsterdamage';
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
		activeCount,
		clearAll,
		fromQuery,
		ownParams,
		setValue,
		toQuery,
		type FilterOption,
		type FilterValues
	} from '$lib/components/filter';
	import { EmptyState, ErrorState, LoadingState } from '$lib/components/state';
	import { buildFailed, listEmpty, pickOne, RECORD_NOUN } from '$lib/states';
	import { isFiltering } from '$lib/globalfilter';
	import { AHEAD, listFiltersFor, withAhead } from '$lib/listfilters';

	type Row = TableTypes[TableName];
	let {
		explorer,
		title
	}: {
		explorer: AnyExplorer;
		title: string;
	} = $props();

	let table = $state.raw<Row[]>();
	let nmr = $state(0);
	let lookups = $state.raw<Lookups>();
	let error = $state<string>();
	// What the list shows is in its address: the quick search, the sort and the selected row. This page's own
	// state leads (the box, the grid and the panel answer the key or click at once) and the address follows a
	// moment later; the address is copied back only when it changes for another reason (Back, Forward, a link
	// to this list), which is when the page is not in the middle of writing it.
	const urlSearch = $derived(readText(page.url.searchParams, PARAM.search));
	let search = $state(untrack(() => urlSearch));
	let searchTimer: ReturnType<typeof setTimeout> | undefined;
	function stopSearchTimer() {
		clearTimeout(searchTimer);
		searchTimer = undefined;
	}
	function typed(text: string) {
		search = text;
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
			if (searchTimer === undefined && !query.writing && search !== q) search = q;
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
			query.set({ [PARAM.search]: null, [PARAM.sort]: null });
		});
	});
	let shown = $state(0);
	let gridWidth = $state<number>();
	let detailHidden = $state(false);
	// A phone shows the detail as a sheet; it opens on a tap, not on a selection restored from the address.
	let detailOpen = $state(false);

	// Each table is fetched when its tab first opens (rooms alone is several MB) and cached by the
	// API client, so coming back to a tab is instant.
	const store = getCharacterStore();
	const settings = getSettingsStore();
	const monsterBoxes = getMonsterFilterStore();

	// The list's filter bar. Its values live in the address under each def's `param`, beside `q`, `sort` and
	// `sel`, and follow the same rule as the search: this page's values lead, the address is copied back only
	// when it changed for another reason.
	const spec = $derived(listFiltersFor(explorer.slug));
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
		if (explorer.slug === 'monsters') monsterBoxes.applyFilters(monsterFilterControls(v));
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
		query.set({ ...Object.fromEntries(ownParams(defs).map((p) => [p, null])), ...toQuery(defs, next) });
	}
	const ahead = $derived(spec?.usableBy ? Number(values.ahead ?? 0) : 0);
	async function load() {
		error = undefined;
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
	}
	onMount(() => {
		void settings.load();
		void openLastCharacter(store);
		void load();
	});

	const computedTab = $derived(explorer.computed);
	const rows = $derived(table && !computedTab ? listRows(explorer, table, { nmr }) : []);
	const columnDefs = $derived(toColDefs(explorer.columns, explorer.defaultSort));
	const slug = $derived(explorer.slug);
	const urlSel = $derived(readInt(page.url.searchParams, PARAM.selected));
	let picked = $state<number | undefined>(untrack(() => urlSel));
	$effect(() => {
		const n = urlSel;
		untrack(() => {
			if (!query.writing) picked = n;
		});
	});
	function select(n: number) {
		picked = n;
		query.set({ [PARAM.selected]: n });
	}
	const selectedId = $derived(picked);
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
		if (slug === 'monsters') void damage.characterChanged(token);
	});
	// Where FilterMonsters would ask "calculate the monster damage first?", the list calculates. Plain, not state:
	// only the next prompt reads it. A run that could not start, failed or was cancelled is MME's "No", so the
	// same question is acted on once.
	let tried: string | undefined;
	let seenHandClears = untrack(() => damage.handClears);
	// What the last build sent for `ask_damage`, and the Try again it has answered: a retry sends the same.
	let lastAsk = true;
	let seenRebuilds = 0;
	async function calculateFirst(q: DamagePrompt) {
		// a run is under way: it bumps damage.version when it ends and the list asks again
		if (damage.busy) return;
		if (promptAction(q, tried) === 'calculate') {
			const id = promptId(q);
			tried = id;
			const who = damageWho(q.mode, store.doc.name, monsterBoxes.partyNames);
			const stored = await damage.calculate(store.doc, q.mode, monsterBoxes.controls.party, who);
			tried = triedAfter(stored, id);
			if (stored) return;
		}
		await damage.dismiss(q);
	}
	let evaluated = $state.raw<{ tab: string; table: EvalTable }>();
	let evalError = $state<string>();
	// Try again asks for the same list: the evaluate effect reads this, and nothing else changed to rerun it.
	let rebuilds = $state(0);
	function rebuild() {
		evalError = undefined;
		rebuilds++;
	}
	const payload = $derived(evaluated && evaluated.tab === computedTab ? evaluated.table : undefined);
	const evalRows = $derived(payload?.rows ?? []);
	// The sort as a string first: the address changes with every selected row, and a new list of sorts each
	// time would rebuild the grid's columns each time.
	const sortText = $derived(readText(page.url.searchParams, PARAM.sort));
	const sorts = $derived(parseSorts(sortText));
	// Counts the header sorts the address could not take, so the columns are applied again (see `sorted`).
	let resort = $state(0);
	const evalDefs = $derived.by(() => {
		void resort;
		if (!payload || !computedTab) return [];
		// a column the list does not have (an old link, a column an option took away) sorts nothing
		const table = payload;
		const known = sorts.filter((s) => hasSortColumn(table, s.col));
		return evalColDefs(computedTab, payload.columns, known.length ? known : explorer.defaultSort, {
			hideNumbers: settings.current.hide_record_numbers,
			table: payload
		});
	});
	function sorted(s: SortSpec[]) {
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
		const again = rebuilds !== seenRebuilds;
		seenRebuilds = rebuilds;
		// record numbers in the cells follow the Settings window
		void settings.current.hide_record_numbers;
		if (!tab) return;
		// The Monsters list also shows damage by the character's attack choice with the bar off.
		const isMonsters = tab === 'monsters';
		// a calculation or clear changes what the list shows
		if (isMonsters) void damage.version;
		// the first list after a Clear by hand shows the cleared damage; the next change of the inputs asks again
		const handClears = isMonsters ? damage.handClears : seenHandClears;
		// Try again is not a change of the inputs: the list a Clear by hand was waiting for still does not ask
		const ask = handClears === seenHandClears && (!again || lastAsk);
		seenHandClears = handClears;
		lastAsk = ask;
		const body = evaluateBody(
			$state.snapshot(store.doc),
			$state.snapshot(bar.filter),
			{
				...(isMonsters
					? { monsters: { ...$state.snapshot(monsterBoxes.controls), ask_damage: ask } }
					: {}),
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
	const shopCharm = $derived(effectiveCharm(shopView.charm, characterCharm(store.evaluated)));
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
		const body = paneBody($state.snapshot(store.doc), $state.snapshot(bar.filter), {
			charm: isShops ? shopCharm : undefined,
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
	const LIST_OF: Record<string, MenuList> = {
		weapons: 'weapons',
		armour: 'armour',
		spells: 'spells',
		monsters: 'monsters',
		shops: 'shops',
		items: 'otherItems',
		races: 'races',
		classes: 'classes'
	};
	const LOC_OF: Record<string, MenuList> = {
		weapons: 'weaponLoc',
		armour: 'armourLoc',
		spells: 'spellLoc',
		shops: 'shopLoc',
		items: 'otherItemLoc',
		monsters: 'monsterDetail'
	};
	const val = (t: string | undefined) => Number.parseFloat(t ?? '') || 0;

	function rowTarget(row: EvalRow): MenuTarget | undefined {
		const l = LIST_OF[slug];
		if (!l) return undefined;
		const cells = row.cells.map((c) => c.text);
		return {
			list: l,
			number: row.number,
			columns: payload?.columns.map((c) => c.header),
			cells,
			shop: isShops ? { charm: shopCharm, showSell: false } : undefined,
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
			const l = LOC_OF[slug];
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
				list: 'monsterDetail',
				number: Number(selectedId),
				cells: [ln.label, ...ln.cells.map((c) => c.text)],
				lines: p.lines && clipLines(p.lines),
				line: ln.target ? { kind: ln.target.table === 'rooms' ? 'room' : ln.target.table.replace(/s$/, ''), number: ln.target.number, tag: ln.cells[0]?.tag } : undefined
			};
		}
	}

	const menuItems = $derived(ctx ? buildMenu({ list: ctx.list, lairStats: ctx.lairStats, autoCalcDamage: true }) : []);

	async function runFor(t: MenuTarget, id: ActionId) {
		const p = livePane;
		// the pane belongs to the selected record: use it when it is the row's
		const mine = p && t.number === p.number && t.list === (LIST_OF[slug] ?? t.list);
		const full: MenuTarget = mine
			? {
					...t,
					detail: t.detail ?? p.text,
					references: p.references.map((r) => ({ text: r.text, subs: r.cells.map((c) => c.text) })),
					lines: t.lines ?? (p.lines && clipLines(p.lines))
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
		if (compareKind && n > 0) {
			const k = compareKind;
			out.push(compareAction(cmp.has(k, n), () => menuActions.addToCompare(k, n, true)));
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
	// A list with no rows says why: the search and the bar's filters (or Usable by) hid them all, or there are none.
	const barFiltered = $derived(search !== '' || activeCount(defs, values) > 0);
	const usableFiltered = $derived(!!spec?.usableBy && isFiltering(bar.filter, store.doc));
	function clearFilters(clearGrid: () => void) {
		changeValues(clearAll(defs, values));
		clearGrid();
		// the same as the bar's "Clear all": the search and the sort go too
		filterReset.epoch++;
	}
	const facetCounts = $derived(
		Object.fromEntries(Object.entries(spec?.facets ?? {}).map(([id, key]) => [id, payload?.facets?.[key]]))
	);
</script>

{#snippet empty({ filtered, clear }: { filtered: boolean; clear: () => void })}
	{@const own = filtered || barFiltered}
	<EmptyState {...listEmpty(title.toLowerCase(), own || usableFiltered)} testid="list-empty">
		{#if own}
			<Button variant="outline" size="sm" data-testid="list-empty-clear" onclick={() => clearFilters(clear)}>Clear filters</Button>
		{/if}
	</EmptyState>
{/snippet}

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
			{#if slug === 'monsters'}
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
			<Button
				variant="outline"
				size="sm"
				class="hidden md:inline-flex"
				aria-pressed={!detailHidden}
				data-testid="toggle-detail"
				onclick={() => (detailHidden = !detailHidden)}
			>
				{detailHidden ? 'Show details' : 'Hide details'}
			</Button>
			{#if explorer.pending.length}
				<span class="text-muted-foreground text-xs" data-testid="pending">
					Needs a character, coming later: {explorer.pending.join(', ')}
				</span>
			{/if}
		{/snippet}
		{#if slug === 'monsters'}
			<ProfileModelNotice />
			<MonsterStatus />
		{/if}
	</FilterBar>

	{#if vsNote}
		<div class="bg-card flex items-center gap-2 rounded-md border px-3 py-1 text-sm" data-testid="vs-mob">
			<span>
				Calculated against {vsNote.name}{slug === 'weapons' ? ` (AC ${vsNote.ac}, DR ${vsNote.dr}, dodge ${vsNote.dodge})` : ` (MR ${vsNote.mr})`}
			</span>
			<Button
				variant="outline"
				size="xs"
				data-testid="vs-mob-clear"
				onclick={() => (slug === 'weapons' ? vsMob.setWeapons(undefined) : vsMob.setSpells(undefined))}>Clear</Button
			>
		</div>
	{/if}

	{#if evalError && payload}
		<!-- a rebuild that failed leaves the last list up; the line says it is not current -->
		<ErrorState inline title="The list could not be refreshed" error={evalError} onretry={rebuild} testid="eval-error" />
	{/if}

	<div class="relative min-h-0 flex-1">
		{#if error}
			<ErrorState what={title.toLowerCase()} {error} onretry={() => void load()} />
		{:else if evalError && !payload}
			<ErrorState title={buildFailed(title.toLowerCase())} error={evalError} onretry={rebuild} testid="eval-error" />
		{:else if !table || (computedTab && !payload)}
			<LoadingState label={title.toLowerCase()} />
		{:else}
			<RowContextMenu items={menuItems} onAction={runMenu} onBefore={() => (ctx = undefined)}>
			<SplitPane storageKey="touchstone.split.{slug}" autoWidth={gridWidth} bind:collapsed={detailHidden} bind:detailOpen detailTitle={groups[0]?.title ?? title}>
				{#snippet left()}
					{#if computedTab}
						<DataGrid
							rows={evalRows}
							columnDefs={evalDefs}
							getRowId={(r: EvalRow) => String(r.number)}
							selectedId={selectedId === undefined ? undefined : String(selectedId)}
							quickFilter={search}
							storageKey={slug}
							onSelect={(r: EvalRow) => select(r.number)}
							onSort={sorted}
							onRowClick={() => (detailOpen = true)}
							onRowContext={(r: EvalRow) => rowMenu(r)}
							onCount={(n) => (shown = n)}
							onWidth={(w) => (gridWidth = w)}
							{empty}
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
						onRowClick={() => (detailOpen = true)}
						onCount={(n) => (shown = n)}
						onWidth={(w) => (gridWidth = w)}
						{empty}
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
						/>
					{:else}
						<div class="bg-card h-full rounded-md border"><EmptyState {...pickOne(RECORD_NOUN[slug] ?? 'record')} /></div>
					{/if}
				{/snippet}
			</SplitPane>
			</RowContextMenu>
		{/if}
	</div>
</div>
