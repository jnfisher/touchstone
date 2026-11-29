<script lang="ts">
	// The Characters page: one list of the Sandbox's characters and the realm's, and the sheet of the picked
	// one beside it. The address names the sheet (`shown`); with none it is the active character's.
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api, type ClassRec, type Race } from '$lib/api';
	import {
		copyToSandbox,
		getActiveCharacter,
		getSandboxStore,
		openLastCharacter,
		type ActiveChoice
	} from '$lib/character.svelte';
	import {
		characterColumns,
		characterFilterDefs,
		characterPath,
		characterRows,
		filterCharacters,
		kindCounts,
		selectedKey,
		type CharacterRow
	} from '$lib/characters';
	import { FilterBar, fromQuery, ownParams, toQuery, type FilterValues } from '$lib/components/filter';
	import { Button } from '$lib/components/ui/button';
	import DataGrid from '$lib/grid/DataGrid.svelte';
	import { realmClient } from '$lib/realm';
	import { getRealmStore } from '$lib/realm.svelte';
	import { query } from '$lib/urlstate.svelte';
	import SplitPane from '../SplitPane.svelte';
	import RealmSheet from './RealmSheet.svelte';
	import SandboxView from './SandboxView.svelte';

	let { shown }: { shown?: ActiveChoice } = $props();

	const realm = getRealmStore();
	const active = getActiveCharacter();
	const sandbox = getSandboxStore();
	const columns = characterColumns();
	const sheet = $derived(shown ?? active.choice);

	let classes = $state.raw<ClassRec[]>([]);
	let races = $state.raw<Race[]>([]);
	let search = $state('');
	let copyError = $state<string>();

	onMount(() => {
		void realm.load();
		void openLastCharacter(sandbox);
		let alive = true;
		Promise.all([api.table('classes'), api.table('races')]).then(
			([c, r]) => {
				if (!alive) return;
				classes = c;
				races = r;
			},
			// without the names the list shows blanks for a Sandbox character's race and class; nothing else needs them
			() => {}
		);
		return () => (alive = false);
	});

	const rows = $derived(
		characterRows({
			doc: sandbox.doc,
			storedName: sandbox.storedName,
			saved: sandbox.saved,
			realm: realm.characters,
			active: active.choice,
			className: (n) => classes.find((c) => c.number === n)?.name ?? '',
			raceName: (n) => races.find((r) => r.number === n)?.name ?? ''
		})
	);
	const defs = $derived(characterFilterDefs(rows));

	// The filter values live in the address. This page's values lead; the address is copied back only when it
	// changed for another reason (Back, a typed link, options that arrived late), never over a write in flight.
	const sameValues = (a: FilterValues, b: FilterValues) => JSON.stringify(toQuery(defs, a)) === JSON.stringify(toQuery(defs, b));
	const urlValues = $derived(fromQuery(defs, (p) => query.params.get(p)));
	let values = $state.raw<FilterValues>(untrack(() => urlValues));
	$effect(() => {
		const v = urlValues;
		untrack(() => {
			if (!query.writing && !sameValues(values, v)) values = v;
		});
	});
	function change(next: FilterValues) {
		values = next;
		query.set({ ...Object.fromEntries(ownParams(defs).map((p) => [p, null])), ...toQuery(defs, next) });
	}

	const filtered = $derived(filterCharacters(rows, values, search));

	const go = (choice: ActiveChoice) => goto(characterPath(choice) + page.url.search, { keepFocus: true, noScroll: true });

	async function pick(row: CharacterRow) {
		if (row.realm) {
			await go({ kind: 'realm', id: row.realm.id });
			return;
		}
		if (row.saved !== undefined && !row.open) await sandbox.load(row.saved);
		await go({ kind: 'sandbox' });
	}

	async function startNew() {
		sandbox.startNew();
		await go({ kind: 'sandbox' });
	}

	$effect(() => {
		const s = sheet;
		if (s.kind === 'realm' && realm.selected !== s.id) void realm.select(s.id);
	});

	async function copy(id: number) {
		copyError = undefined;
		try {
			await copyToSandbox(sandbox, await realmClient.input(id));
			await go({ kind: 'sandbox' });
		} catch (e) {
			copyError = e instanceof Error ? e.message : String(e);
		}
	}
</script>

<div class="flex h-full min-h-0 flex-col" data-testid="character-tab">
	<SplitPane storageKey="touchstone.split.characters">
		{#snippet left()}
			<div class="flex h-full min-h-0 flex-col gap-2">
				<FilterBar
					title="Characters"
					shown={filtered.length}
					total={rows.length}
					ready={realm.list !== undefined || realm.error !== undefined}
					bind:search
					{defs}
					{values}
					counts={{ kind: kindCounts(rows) }}
					onchange={change}
				>
					{#snippet actions()}
						<Button size="sm" variant="outline" data-testid="char-new" onclick={() => void startNew()}>New sandbox character</Button>
					{/snippet}
				</FilterBar>
				{#if realm.error}
					<p class="text-destructive" role="alert">Could not load the realm: {realm.error}</p>
				{/if}
				<div class="min-h-0 flex-1">
					<DataGrid
						rows={filtered}
						columnDefs={columns}
						getRowId={(r: CharacterRow) => r.key}
						selectedId={selectedKey(rows, sheet)}
						storageKey="characters"
						onSelect={(r: CharacterRow) => void pick(r)}
					/>
				</div>
				{#if realm.list && !realm.available}
					<p class="text-muted-foreground text-sm" data-testid="realm-unavailable">
						This data source has no realm characters. The Sandbox works on any source.
					</p>
				{/if}
			</div>
		{/snippet}
		{#snippet right()}
			{#if sheet.kind === 'sandbox'}
				<div class="h-full overflow-auto"><SandboxView /></div>
			{:else}
				<div class="h-full overflow-auto">
					{#if copyError}<p class="text-destructive mb-2 text-sm" role="alert">{copyError}</p>{/if}
					{#if realm.detailError}
						<p class="text-destructive" role="alert">Could not load the character: {realm.detailError}</p>
					{:else if realm.detail && realm.detail.id === sheet.id}
						<RealmSheet
							detail={realm.detail}
							input={realm.input}
							isActive={active.realmId === sheet.id}
							onActive={() => active.select({ kind: 'realm', id: sheet.id })}
							onCopy={() => void copy(sheet.id)}
						/>
					{:else}
						<p class="text-muted-foreground text-sm" data-testid="pick-hint">Loading the character...</p>
					{/if}
				</div>
			{/if}
		{/snippet}
	</SplitPane>
</div>
