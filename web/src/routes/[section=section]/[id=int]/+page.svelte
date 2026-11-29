<script lang="ts">
	// A record's own page (`/weapons/12`): the pane the list shows beside the row, at an address that can be
	// bookmarked and shared. The router keeps this component when only the address changes, so everything
	// here follows `page.params` instead of being read once.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { api, type TableName, type TableTypes } from '$lib/api';
	import DetailPane from '$lib/components/DetailPane.svelte';
	import { Button } from '$lib/components/ui/button';
	import { getCharacterStore, openLastCharacter } from '$lib/character.svelte';
	import { PaneError, paneBody, paneClient, paneKind, type Pane, type RefTarget } from '$lib/detail';
	import { roomsView, shopView } from '$lib/explorer-state.svelte';
	import { explorerFor } from '$lib/explorers';
	import { pathForTarget } from '$lib/follow';
	import { getGlobalFilterStore } from '$lib/globalfilter.svelte';
	import { getMonsterFilterStore } from '$lib/monsters.svelte';
	import { hasRecordPage, listPath, parseRecordId } from '$lib/recordurl';
	import { isRoomList } from '$lib/rooms';
	import { SECTIONS } from '$lib/sections';
	import { getSettingsStore } from '$lib/settings.svelte';

	type Row = TableTypes[TableName];

	const store = getCharacterStore();
	const settings = getSettingsStore();
	const bar = getGlobalFilterStore();
	const monsterBoxes = getMonsterFilterStore();
	// the pane is worked out for the character the lists use
	onMount(() => void openLastCharacter(store));

	const section = $derived(SECTIONS.find((s) => s.slug === page.params.section));
	const slug = $derived(section?.slug);
	const number = $derived(parseRecordId(page.params.id));
	const explorer = $derived(slug && hasRecordPage(slug) ? explorerFor(slug) : undefined);
	const kind = $derived(slug ? paneKind(slug) : undefined);

	// Answers are kept with the section they were asked for: one that arrives after the address has moved
	// on to another section must not be shown as that section's.
	let loaded = $state.raw<{ slug: string; rows: Row[] }>();
	let loadFailed = $state<{ slug: string; message: string }>();
	$effect(() => {
		const ex = explorer;
		if (!ex) return;
		let stale = false;
		api.table(ex.table).then(
			(rows) => {
				if (stale) return;
				loaded = { slug: ex.slug, rows };
				loadFailed = undefined;
			},
			(e: unknown) => {
				if (!stale) loadFailed = { slug: ex.slug, message: e instanceof Error ? e.message : String(e) };
			}
		);
		return () => {
			stale = true;
		};
	});
	const table = $derived(loaded && loaded.slug === slug ? loaded.rows : undefined);
	const loadError = $derived(loadFailed && loadFailed.slug === slug ? loadFailed.message : undefined);
	const record = $derived(
		explorer && number !== undefined ? table?.find((r) => String(explorer.rowId(r)) === String(number)) : undefined
	);

	// The same request as the list's panel sends for this record, so the two show the same values. The shop
	// boxes are the ones the Shops list last set: this page has none of its own.
	let pane = $state.raw<Pane>();
	let paneFailed = $state<{ key: string; status?: number; message: string }>();
	const paneKey = $derived(`${kind}/${number}`);
	$effect(() => {
		const k = kind;
		const n = number;
		if (!k || n === undefined) return;
		const key = paneKey;
		// the server writes record numbers into the text or leaves them out by this setting
		void settings.current.hide_record_numbers;
		const isShops = k === 'shops';
		const body = paneBody($state.snapshot(store.doc), $state.snapshot(bar.filter), {
			charm: isShops ? (shopView.buying || shopView.selling ? shopView.charm : 0) : undefined,
			showSell: isShops && shopView.selling,
			shopsFirst: k === 'items' && settings.current.shops_first,
			options: k === 'monsters' ? { monsters: $state.snapshot(monsterBoxes.controls) } : undefined,
			keepCharacter: k === 'monsters'
		});
		const ctl = new AbortController();
		paneClient.pane(k, n, body, ctl.signal).then(
			(p) => {
				pane = p;
				paneFailed = undefined;
			},
			(e: unknown) => {
				if (ctl.signal.aborted) return;
				paneFailed = {
					key,
					status: e instanceof PaneError ? e.status : undefined,
					message: e instanceof Error ? e.message : String(e)
				};
			}
		);
		return () => ctl.abort();
	});
	// A pane for another record would flash while the new one loads.
	const livePane = $derived(pane && pane.kind === kind && pane.number === number ? pane : undefined);
	const paneFailure = $derived(paneFailed && paneFailed.key === paneKey ? paneFailed : undefined);

	const missing = $derived(
		!explorer || number === undefined || (table !== undefined && !record) || paneFailure?.status === 404
	);

	async function follow(r: { target: RefTarget | null; text?: string; label?: string; cells?: { text: string }[] }) {
		if (!r.target) return;
		if (r.target.table === 'rooms' && r.target.key && isRoomList(r.target.key)) {
			// GotoLocation -> ShowRoomCmdRoomList: the row's text (its first sub-item's when it has one) and percent
			const withCells = (r.cells?.length ?? 0) > 0;
			roomsView.list = { key: r.target.key, rowText: withCells ? r.cells![0].text : (r.text ?? ''), percent: withCells ? (r.text ?? '').trim() : '' };
			void goto('/rooms');
			return;
		}
		const to = await pathForTarget(r.target);
		if (to) void goto(to);
	}
</script>

<div data-testid="record-page" class="mx-auto flex h-full max-w-3xl min-h-0 flex-col gap-2">
	{#if section}
		<div class="flex items-center">
			<!-- Character and Compare have no row to land on: their link is the page itself -->
			<Button variant="link" size="sm" class="px-0" href={listPath(section.slug, explorer ? number : undefined)} data-testid="record-list-link">
				Show in {section.label}
			</Button>
		</div>
	{/if}
	{#if missing}
		<p data-testid="not-found" class="text-muted-foreground">No {page.params.section} record {page.params.id}.</p>
	{:else if loadError}
		<p class="text-destructive" role="alert">Could not load {section?.label.toLowerCase()}: {loadError}</p>
	{:else if !explorer || !record}
		<p class="text-muted-foreground" data-testid="loading">Loading...</p>
	{:else}
		<div class="min-h-0 flex-1">
			<DetailPane
				groups={[{ title: explorer.title(record), rows: [] }]}
				pane={livePane}
				error={paneFailure?.message}
				onLink={(r) => void follow(r)}
			/>
		</div>
	{/if}
</div>
