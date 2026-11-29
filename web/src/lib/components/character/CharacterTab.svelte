<script lang="ts">
	// The Characters page: one list of the Sandbox's characters and the realm's, and the sheet of the picked
	// one beside it. The address names the sheet (`shown`); with none it is the active character's.
	import { EmptyState, ErrorState, LoadingState } from '$lib/components/state';
	import { listEmpty } from '$lib/states';
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api, type ClassRec, type Race } from '$lib/api';
	import type { CharacterDoc } from '$lib/character';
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
		turns,
		type CharacterRow
	} from '$lib/characters';
	import { FilterBar, activeCount, clearAll, fromQuery, ownParams, toQuery, type FilterValues } from '$lib/components/filter';
	import { Button } from '$lib/components/ui/button';
	import DataGrid from '$lib/grid/DataGrid.svelte';
	import { realmClient } from '$lib/realm';
	import { getRealmStore } from '$lib/realm.svelte';
	import { query } from '$lib/urlstate.svelte';
	import SplitPane from '../SplitPane.svelte';
	import RealmSheet from './RealmSheet.svelte';
	import SandboxView from './SandboxView.svelte';

	let { shown }: { shown?: ActiveChoice } = $props();

	// The list opens no wider than its first columns (name, kind, race, class, level); the realm's further
	// columns scroll, and the sheet, which is the page's subject, gets the rest. The divider still drags.
	const LIST_MAX = 440;
	let listWidth = $state<number>();

	const realm = getRealmStore();
	const active = getActiveCharacter();
	const sandbox = getSandboxStore();
	const columns = characterColumns();
	const sheet = $derived(shown ?? active.choice);

	let classes = $state.raw<ClassRec[]>([]);
	let races = $state.raw<Race[]>([]);
	let search = $state('');
	let detailOpen = $state(false);
	// the character the copy failed for: the message is that sheet's, not the next one's
	let copyError = $state.raw<{ id: number; text: string }>();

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

	// The sheet's row, when the list shows it. The grid applies it again when its rows change, so a row that
	// arrives after its id (the realm list after a reload, a first save's rename) is selected all the same.
	const wanted = $derived(selectedKey(rows, sheet));
	const selectedId = $derived(filtered.some((r) => r.key === wanted) ? wanted : undefined);

	const go = (choice: ActiveChoice) => goto(characterPath(choice) + page.url.search, { keepFocus: true, noScroll: true });

	// Whatever replaces the character in the editor, or leaves its sheet, waits its turn. The Sandbox store saves
	// the open character before it opens another, and the Sandbox's sheet saves it when it leaves the screen.
	// A save that lands after another character was opened takes that for a rename and deletes the saved
	// character; walking the list with the arrow keys, across saved and realm rows, did it.
	const inTurn = turns();
	// The newest wish wins: an older one still waiting neither opens its character nor moves the address.
	let picks = 0;
	let waiting = 0;

	async function pick(row: CharacterRow) {
		// The sheet already on screen: a click on its own row opens nothing. While a pick waits, "on screen" is about to change.
		if (row.key === wanted && waiting === 0) return;
		const mine = ++picks;
		const name = row.saved;
		waiting++;
		try {
			// asked when its turn comes: the pick before it may have opened another character
			await inTurn(async () => {
				if (mine === picks && name !== undefined && sandbox.storedName !== name) await sandbox.load(name);
			});
		} finally {
			waiting--;
		}
		if (mine === picks) await go(row.realm ? { kind: 'realm', id: row.realm.id } : { kind: 'sandbox' });
	}

	async function startNew() {
		const mine = ++picks;
		await inTurn(async () => {
			// a save still on its way would name the blank character after the one it saved
			await sandbox.flush();
			sandbox.startNew();
		});
		if (mine === picks) await go({ kind: 'sandbox' });
	}

	// A source without a realm answers every character with "no realm": nothing to ask for.
	const noRealm = $derived(realm.list !== undefined && !realm.available);
	$effect(() => {
		const s = sheet;
		if (s.kind === 'realm' && !noRealm && realm.selected !== s.id) void realm.select(s.id);
	});

	// "Copy to sandbox", and the planner's "Try ... in the Sandbox" with the set it planned (`doc`): either replaces
	// the Sandbox's character, so it waits its turn with the picks. Resolves to the error, if any.
	async function copy(id: number, doc?: CharacterDoc): Promise<string | undefined> {
		copyError = undefined;
		const mine = ++picks;
		let failed: string | undefined;
		await inTurn(async () => {
			try {
				await copyToSandbox(sandbox, doc ?? (await realmClient.input(id)));
			} catch (e) {
				failed = e instanceof Error ? e.message : String(e);
			}
		});
		// the planner shows its own failure beside its buttons
		if (failed !== undefined && !doc) copyError = { id, text: failed };
		if (failed === undefined && mine === picks) await go({ kind: 'sandbox' });
		return failed;
	}
</script>

<div class="flex h-full min-h-0 flex-col" data-testid="character-tab">
	<SplitPane storageKey="touchstone.split.characters" autoWidth={listWidth === undefined ? undefined : Math.min(listWidth, LIST_MAX)} bind:detailOpen detailTitle={rows.find((r) => r.key === selectedId)?.name || 'Characters'}>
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
					<!-- no mascot: the Sandbox's characters are still listed right under it -->
					<ErrorState what="the realm" error={realm.error} pose="none" class="py-2" onretry={() => void realm.refresh()} testid="realm-error" />
				{/if}
				<div class="min-h-0 flex-1">
					<DataGrid
						rows={filtered}
						columnDefs={columns}
						getRowId={(r: CharacterRow) => r.key}
						{selectedId}
						storageKey="characters"
						onSelect={(r: CharacterRow) => void pick(r)}
						onRowClick={() => (detailOpen = true)}
						onWidth={(w) => (listWidth = w)}
					>
						{#snippet empty({ filtered, clear })}
							{@const own = filtered || search !== '' || activeCount(defs, values) > 0}
							<EmptyState {...listEmpty('characters', own)} size="sm" testid="list-empty">
								{#if own}
									<Button
										variant="outline"
										size="sm"
										data-testid="list-empty-clear"
										onclick={() => {
											search = '';
											change(clearAll(defs, values));
											clear();
										}}>Clear filters</Button
									>
								{/if}
							</EmptyState>
						{/snippet}
					</DataGrid>
				</div>
				{#if noRealm}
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
					{#if copyError?.id === sheet.id}<ErrorState inline class="mb-2" error={copyError.text} />{/if}
					{#if noRealm}
						<p class="text-muted-foreground text-sm" data-testid="pick-hint">
							This address names a realm character, and this data source has no realm.
						</p>
					{:else if realm.detailError}
						<ErrorState what="the character" error={realm.detailError} onretry={() => void realm.refresh()} testid="realm-detail-error" />
					{:else if realm.detail && realm.detail.id === sheet.id}
						<RealmSheet
							detail={realm.detail}
							input={realm.input}
							isActive={active.realmId === sheet.id}
							onActive={() => active.select({ kind: 'realm', id: sheet.id })}
							onCopy={() => void copy(sheet.id)}
							onTry={(doc) => copy(sheet.id, doc)}
						/>
					{:else}
						<LoadingState label="the character" shape="panel" testid="pick-hint" />
					{/if}
				</div>
			{/if}
		{/snippet}
	</SplitPane>
</div>
