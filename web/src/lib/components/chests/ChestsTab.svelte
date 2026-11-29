<script lang="ts">
	import { Hint } from '$lib/components/ui/hint';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	// The Chests tab: the chest list on the left; on the right the selected chest's contents (chance, sell price and
	// expected value at the charm in the box) and who drops it. The sale values are touchstone's own, not MME's
	// (docs/differences.md, "Chests tab").
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { EmptyState, ErrorState, LoadingState } from '$lib/components/state';
	import { listEmpty, pickOne } from '$lib/states';
	import { onDestroy, onMount, untrack } from 'svelte';
	import type { RefTarget } from '$lib/detail';
	import { pathForTarget } from '$lib/follow';
	import { dropperColumns, dropperRows, contentColumns, summaryColumns, type ChestContent, type ChestSummary, type DropperRow } from '$lib/chests';
	import { getChestsStore } from '$lib/chests.svelte';
	import { roomsView } from '$lib/explorer-state.svelte';
	import { isRoomList } from '$lib/rooms';
	import DataGrid from '$lib/grid/DataGrid.svelte';
	import { PARAM, readInt, readText } from '$lib/urlstate';
	import { query } from '$lib/urlstate.svelte';
	import SplitPane from '../SplitPane.svelte';

	const store = getChestsStore();
	const summaryDefs = summaryColumns();
	const contentDefs = contentColumns();
	const dropperDefs = dropperColumns();

	// The quick search and the selected chest are in the address, as on every list (see ExplorerView): the box
	// and the store lead, the address follows, and it is copied back only while this page is not writing it.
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
	let shown = $state(0);
	let gridWidth = $state<number>();
	let collapsed = $state(false);
	let detailOpen = $state(false);

	const listed = (item: number) => store.list?.chests.some((c) => c.item === item) ?? false;
	// On a second visit the list is on screen while it loads again, and a chest clicked meanwhile is not in
	// the address yet: that click stands, not the address.
	let chosen = false;
	onMount(() => {
		void store.load().then(() => {
			if (chosen) return;
			// the chest the address asks for (`/chests/<n>` leads here as `?sel=<n>`), else the first in the list
			const want = readInt(page.url.searchParams, PARAM.selected);
			const pick = want !== undefined && listed(want) ? want : store.list?.chests[0]?.item;
			if (pick !== undefined) void store.select(pick);
		});
	});
	// Back, Forward or a link to this list named another chest
	const urlSel = $derived(readInt(page.url.searchParams, PARAM.selected));
	$effect(() => {
		const n = urlSel;
		untrack(() => {
			if (n !== undefined && !query.writing && n !== store.selected && listed(n)) void store.select(n);
		});
	});

	const droppers = $derived(store.detail ? dropperRows(store.detail.droppers) : []);
	const monsterCount = $derived(droppers.filter((d) => d.kind === 'monster').length);

	async function follow(t: RefTarget | null) {
		if (!t) return;
		if (t.table === 'rooms' && t.key && isRoomList(t.key)) {
			roomsView.list = { key: t.key, rowText: '', percent: '' };
			void goto('/rooms');
			return;
		}
		const to = await pathForTarget(t);
		if (to) void goto(to);
	}
</script>

<div class="flex h-full min-h-0 flex-col gap-2" data-testid="chests-tab">
	<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
		<h2 class="text-base font-semibold" data-testid="title">Chests</h2>
		<span class="text-muted-foreground text-sm tabular-nums" data-testid="count" aria-live="polite">
			{#if store.list}{shown.toLocaleString('en-US')} of {store.list.chests.length.toLocaleString('en-US')}{/if}
		</span>
		<Input
			type="search"
			data-list-filter
			placeholder="Search..."
			aria-label="Search Chests"
			value={search}
			oninput={(e) => typed(e.currentTarget.value)}
			class="px-3 sm:w-56"
		/>
		<label class="flex items-center gap-1 text-sm">
			Charm
			<Hint text="Sell prices and the average sale use this charm (50 by default)">
				{#snippet children(props)}
					<Input
						{...props}
						numeric
						class="w-16"
						inputmode="numeric"
						aria-label="Charm"
						aria-invalid={store.charmInvalid}
						data-testid="chest-charm"
						value={store.charmText}
						oninput={(e) => void store.setCharmText(e.currentTarget.value)}
					/>
				{/snippet}
			</Hint>
		</label>
		<Button
			variant="outline"
			size="sm"
			class="hidden md:inline-flex"
			aria-pressed={!collapsed}
			data-testid="toggle-detail"
			onclick={() => (collapsed = !collapsed)}
		>
			{collapsed ? 'Show details' : 'Hide details'}
		</Button>
	</div>

	<div class="relative min-h-0 flex-1">
		{#if store.error}
			<ErrorState what="chests" error={store.error} onretry={() => void store.load()} />
		{:else if !store.list}
			<LoadingState label="chests" />
		{:else}
			<SplitPane storageKey="touchstone.split.chests" autoWidth={gridWidth === undefined ? undefined : Math.min(gridWidth, 750)} bind:collapsed bind:detailOpen detailTitle={store.detail?.name ?? 'Chests'}>
				{#snippet left()}
					<DataGrid
						rows={store.list!.chests}
						columnDefs={summaryDefs}
						getRowId={(r: ChestSummary) => String(r.item)}
						selectedId={store.selected === undefined ? undefined : String(store.selected)}
						quickFilter={search}
						storageKey="chests"
						onRowClick={() => (detailOpen = true)}
						onSelect={(r: ChestSummary) => {
							chosen = true;
							query.set({ [PARAM.selected]: r.item });
							void store.select(r.item);
						}}
						onCount={(n) => (shown = n)}
						onWidth={(w) => (gridWidth = w)}
					>
						{#snippet empty({ filtered, clear })}
							{@const own = filtered || search !== ''}
							<EmptyState {...listEmpty('chests', own)} testid="list-empty">
								{#if own}
									<Button
										variant="outline"
										size="sm"
										data-testid="list-empty-clear"
										onclick={() => {
											stopSearchTimer();
											search = '';
											query.set({ [PARAM.search]: null });
											clear();
										}}>Clear filters</Button
									>
								{/if}
							</EmptyState>
						{/snippet}
					</DataGrid>
				{/snippet}
				{#snippet right()}
					{#if store.detailError}
						<ErrorState what="the chest" error={store.detailError} onretry={() => void store.load()} />
					{:else if store.detail}
						{@const d = store.detail}
						<div class="flex h-full min-h-0 flex-col gap-2" data-testid="chest-detail">
							<div class="bg-card rounded-md border px-3 py-2">
								<div class="text-sm font-semibold" data-testid="chest-name">{d.name} <span class="text-muted-foreground font-normal">({d.item})</span></div>
								<div class="text-muted-foreground text-[13px]" data-testid="chest-average">
									{#if d.contents.length}
										Average sale of one opening at charm {d.charm}:
										<span class="text-foreground">{d.average_short}</span>
										<span class="tabular-nums">({d.average})</span>
									{:else}
										This chest gives nothing.
									{/if}
								</div>
							</div>
							<section class="flex min-h-0 flex-[3] flex-col gap-1">
								<h3 class="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">Contents ({d.contents.length})</h3>
								<div class="min-h-0 flex-1" data-testid="chest-contents" data-item-rows>
									<DataGrid
										rows={d.contents}
										columnDefs={contentDefs}
										getRowId={(r: ChestContent) => String(r.item)}
										storageKey="chest-contents"
										onRowClick={(r: ChestContent) => void follow({ table: 'items', number: r.item })}
									/>
								</div>
							</section>
							<section class="flex min-h-0 flex-[2] flex-col gap-1">
								<h3 class="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
									Dropped by ({monsterCount} {monsterCount === 1 ? 'monster' : 'monsters'}{droppers.length > monsterCount ? `, ${droppers.length - monsterCount} other` : ''})
								</h3>
								<div class="min-h-0 flex-1" data-testid="chest-droppers">
									{#if droppers.length}
										<DataGrid
											rows={droppers}
											columnDefs={dropperDefs}
											getRowId={(r: DropperRow) => r.id}
											storageKey="chest-droppers"
											onRowClick={(r: DropperRow) => void follow(r.target)}
										/>
									{:else}
										<EmptyState size="sm" pose="none" testid="chest-droppers-empty" title="Nothing in the data says where this chest comes from." />
									{/if}
								</div>
							</section>
						</div>
					{:else}
						<div class="bg-card h-full rounded-md border"><EmptyState {...pickOne('chest')} /></div>
					{/if}
				{/snippet}
			</SplitPane>
		{/if}
	</div>
</div>
