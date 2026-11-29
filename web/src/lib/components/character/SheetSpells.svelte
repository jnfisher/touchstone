<script lang="ts">
	// The character sheet's Spells section: what the character has learned, and on request the list MME's
	// Spell Book window made for the sheet's own class, level and alignment. The server decides the list
	// (`cmdListSpells_Click`) and builds the rows; this shows them.
	import { EmptyState, ErrorState, LoadingState } from '$lib/components/state';
	import { goto } from '$app/navigation';
	import { api, type ClassRec, type SpellBookClass } from '$lib/api';
	import type { CharacterDoc } from '$lib/character';
	import type { CharacterStore } from '$lib/character.svelte';
	import { buildMenu, type ActionId } from '$lib/contextmenu';
	import { evaluateBody, evaluateClient, toColDefs, type EvalRow, type EvalTable } from '$lib/evaluate';
	import { DEFAULT_FILTER } from '$lib/globalfilter';
	import { createMenuActions, type MenuTarget } from '$lib/menuactions.svelte';
	import { recordPath } from '$lib/recordurl';
	import { learnedChips, needsSpellNames, sheetBookRequest, type LearnedSpell } from '$lib/sheetspells';
	import { ChipList } from '$lib/components/detail';
	import RowContextMenu from '$lib/components/RowContextMenu.svelte';
	import DataGrid from '$lib/grid/DataGrid.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';

	let {
		doc,
		learned,
		chars
	}: { doc: CharacterDoc | undefined; learned: LearnedSpell[]; chars?: CharacterStore } = $props();

	// the store the menu edits is read once: the Sandbox sheet always passes the same store
	// svelte-ignore state_referenced_locally
	const actions = createMenuActions(chars ? { chars } : {});

	let shown = $state(false);
	let everyLevel = $state(false);
	// a retry asks again for the same character: the effect reads this so the same snapshot is sent once more
	let attempt = $state(0);
	let table = $state.raw<EvalTable>();
	let sortAscending = $state(true);
	let error = $state<string>();
	let ctx = $state.raw<MenuTarget>();
	let spellNames = $state.raw<Map<number, string>>(new Map());
	let classes: ClassRec[] | undefined;
	const boxesByClass = new Map<number, SpellBookClass>();

	const hasClass = $derived(doc !== undefined && doc.class !== null);

	// a name that is missing is looked up once, and only when some entry lacks one
	$effect(() => {
		if (!needsSpellNames(learned) || spellNames.size) return;
		void api
			.table('spells')
			.then((t) => (spellNames = new Map(t.map((s) => [s.number, s.name ?? '']))))
			.catch(() => {});
	});
	const chips = $derived(learnedChips(learned, spellNames));

	$effect(() => {
		if (!shown || !doc || doc.class === null) return;
		const snap = $state.snapshot(doc);
		const every = everyLevel;
		void attempt;
		let stale = false;
		const timer = setTimeout(() => {
			void run(snap, every, () => stale);
		}, 200);
		return () => {
			stale = true;
			clearTimeout(timer);
		};
	});

	async function run(snap: CharacterDoc, every: boolean, dropped: () => boolean) {
		try {
			classes ??= await api.table('classes');
			const cls = classes.find((c) => c.number === snap.class);
			let boxes = snap.class === null ? undefined : boxesByClass.get(snap.class);
			if (snap.class !== null && !boxes) {
				// a failed read counts as no boxes for this list only: kept, it would give every later list of
				// the class "any magery" after one dropped request
				boxes = await api.spellBookClass(snap.class).catch(() => undefined);
				if (boxes) boxesByClass.set(snap.class, boxes);
			}
			const req = sheetBookRequest(snap, cls, boxes, every);
			if (!req) return;
			const out = await api.spellBookList(req);
			let next: EvalTable;
			if (out.spells.length === 0) {
				next = { columns: [], rows: [] };
			} else {
				next = await evaluateClient.evaluate(
					'spells',
					evaluateBody(out.uses_character ? snap : undefined, { ...DEFAULT_FILTER, use_character: true }, { numbers: out.spells })
				);
			}
			if (dropped()) return;
			sortAscending = out.sort_ascending;
			table = next;
			error = undefined;
		} catch (e) {
			if (!dropped()) error = e instanceof Error ? e.message : String(e);
		}
	}

	// MME sorts by the level column (5th); the sheet always filters, so highest first
	const defs = $derived(
		table ? toColDefs('spells', table.columns, { col: table.columns[4]?.id ?? '', dir: sortAscending ? 'asc' : 'desc' }) : []
	);

	function rowMenu(r: EvalRow) {
		ctx = { list: 'spellBook', number: r.number, columns: table?.columns.map((c) => c.header), cells: r.cells.map((c) => c.text) };
	}
	const menuItems = $derived(ctx ? buildMenu({ list: 'spellBook' }) : []);
	async function runMenu(id: ActionId) {
		return ctx ? actions.run(id, ctx) : undefined;
	}
	function retry() {
		// back to the loading state: the table from before the failure is not this request's answer
		error = undefined;
		table = undefined;
		attempt++;
	}
	function open(r: EvalRow) {
		void goto(recordPath('spells', r.number));
	}
</script>

<div data-testid="sheet-spells-body" class="flex flex-col gap-3">
	<div data-testid="sheet-spellbook">
		{#if chips.length}
			<ChipList items={chips} />
		{:else}
			<EmptyState size="sm" pose="none" testid="sheet-spellbook-empty" title="No spells learned." />
		{/if}
	</div>

	<div class="flex flex-wrap items-center gap-3">
		<Button variant="outline" size="sm" data-testid="sheet-spells-list" disabled={!hasClass} onclick={() => (shown = true)}>
			List the spells this class can cast
		</Button>
		<label class="flex items-center gap-2 text-sm">
			<Switch bind:checked={everyLevel} disabled={!hasClass} data-testid="sheet-spells-all" />
			Every level
		</label>
		{#if !hasClass}<span class="text-muted-foreground text-sm">Pick a class to list its spells.</span>{/if}
	</div>

	{#if shown && hasClass}
		{#if error}
			<!-- a failed request leaves the previous answer in `table`; showing it under the error would pass it off as current -->
			<ErrorState what="the spells" {error} onretry={retry} testid="sheet-spells-error" />
		{:else if !table}
			<LoadingState label="spells" rows={4} testid="sheet-spells-loading" />
		{:else if table.rows.length}
			<div class="h-96">
				<RowContextMenu items={menuItems} onAction={runMenu} onBefore={() => (ctx = undefined)}>
					<DataGrid
						rows={table.rows}
						columnDefs={defs}
						getRowId={(r: EvalRow) => String(r.number)}
						storageKey="spell-book"
						onRowContext={(r: EvalRow) => rowMenu(r)}
						onRowDoubleClick={open}
					/>
				</RowContextMenu>
			</div>
		{:else}
			<EmptyState size="sm" pose="none" testid="sheet-spells-empty" title="No spells for this class at this level." />
		{/if}
		{#if table && !error}
			<p class="text-muted-foreground text-xs" data-testid="sheet-spells-count">
				{table.rows.length.toLocaleString('en-US')} spells
			</p>
		{/if}
	{/if}
</div>
