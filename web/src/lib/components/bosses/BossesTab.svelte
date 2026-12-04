<script lang="ts">
	// The Bosses tab: the notable monsters grouped by the area they live in (or by a rough level band), each
	// with what it takes to fight it (the magic a weapon needs, its defences, hit points and damage) and what it
	// drops. The selected boss shows the regular monster view on the right. The area and the rough level are
	// touchstone's own guides (docs/differences.md, "Bosses tab").
	import { page } from '$app/state';
	import { onDestroy, onMount, untrack } from 'svelte';
	import {
		DAMAGE_HINT,
		GROUP_BY,
		LEVEL_HINT,
		dropText,
		expText,
		groupBosses,
		magicHint,
		magicText,
		parseGroupBy,
		parseLevel,
		sortedDrops,
		type Boss
	} from '$lib/bosses';
	import { getBossesStore } from '$lib/bosses.svelte';
	import { RecordView } from '$lib/components/detail';
	import { INLINE_LINK_CLASS, toneClass } from '$lib/components/detail/view';
	import { EmptyState, ErrorState, LoadingState } from '$lib/components/state';
	import { Button } from '$lib/components/ui/button';
	import { HintTerm } from '$lib/components/ui/hint';
	import { Input } from '$lib/components/ui/input';
	import { listEmpty, pickOne } from '$lib/states';
	import { PARAM, readInt, readText } from '$lib/urlstate';
	import { query } from '$lib/urlstate.svelte';
	import SplitPane from '../SplitPane.svelte';

	/** The address parameters of the tab's own boxes, beside `q` and `sel`. */
	const BY = 'by';
	const MIN = 'min';
	const MAX = 'max';

	const store = getBossesStore();

	// As on every list (see ExplorerView): the boxes lead, the address follows, and the address is copied back
	// only while this page is not writing it (Back, Forward, a link).
	const urlSearch = $derived(readText(page.url.searchParams, PARAM.search));
	const urlBy = $derived(parseGroupBy(page.url.searchParams.get(BY)));
	const urlMin = $derived(page.url.searchParams.get(MIN) ?? '');
	const urlMax = $derived(page.url.searchParams.get(MAX) ?? '');
	let search = $state(untrack(() => urlSearch));
	let by = $state(untrack(() => urlBy));
	let minText = $state(untrack(() => urlMin));
	let maxText = $state(untrack(() => urlMax));
	let timer: ReturnType<typeof setTimeout> | undefined;
	function stopTimer() {
		clearTimeout(timer);
		timer = undefined;
	}
	// one write when the typing pauses, not one for every letter
	function later(change: Record<string, string>) {
		stopTimer();
		timer = setTimeout(() => {
			timer = undefined;
			query.set(change);
		}, 200);
	}
	onDestroy(stopTimer);
	$effect(() => {
		const [q, b, lo, hi] = [urlSearch, urlBy, urlMin, urlMax];
		untrack(() => {
			if (timer !== undefined || query.writing) return;
			search = q;
			by = b;
			minText = lo;
			maxText = hi;
		});
	});

	const range = $derived({ min: parseLevel(minText), max: parseLevel(maxText) });
	const groups = $derived(store.list ? groupBosses(store.list.bosses, by, search, range) : []);
	const shown = $derived(groups.reduce((n, g) => n + g.bosses.length, 0));
	const filtered = $derived(search.trim() !== '' || range.min !== undefined || range.max !== undefined);

	let selected = $state<number>();
	let collapsed = $state(false);
	let detailOpen = $state(false);
	const selectedBoss = $derived(store.list?.bosses.find((b) => b.number === selected));

	const listed = (n: number) => store.list?.bosses.some((b) => b.number === n) ?? false;
	let chosen = false;
	onMount(() => {
		void store.load().then(() => {
			if (chosen) return;
			const want = readInt(page.url.searchParams, PARAM.selected);
			if (want !== undefined && listed(want)) selected = want;
		});
	});
	const urlSel = $derived(readInt(page.url.searchParams, PARAM.selected));
	$effect(() => {
		const n = urlSel;
		untrack(() => {
			if (n !== undefined && !query.writing && n !== selected && listed(n)) selected = n;
		});
	});

	function pick(b: Boss) {
		chosen = true;
		selected = b.number;
		detailOpen = true;
		query.set({ [PARAM.selected]: String(b.number) });
	}

	function setBy(next: (typeof GROUP_BY)[number]['id']) {
		by = next;
		query.set({ [BY]: next === 'area' ? '' : next });
	}

	function clearFilters() {
		stopTimer();
		search = '';
		minText = '';
		maxText = '';
		query.set({ [PARAM.search]: '', [MIN]: '', [MAX]: '' });
	}
</script>

<div class="flex h-full min-h-0 flex-col gap-2" data-testid="bosses-tab">
	<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
		<h2 class="text-base font-semibold" data-testid="title">Bosses</h2>
		<span class="text-muted-foreground text-sm tabular-nums" data-testid="count" aria-live="polite">
			{#if store.list}{shown.toLocaleString('en-US')} of {store.list.bosses.length.toLocaleString('en-US')}{/if}
		</span>
		<Input
			type="search"
			data-list-filter
			placeholder="Search name, area, drop..."
			aria-label="Search Bosses"
			value={search}
			oninput={(e) => {
				search = e.currentTarget.value;
				later({ [PARAM.search]: search });
			}}
			class="px-3 sm:w-56"
		/>
		<div class="flex items-center gap-1 text-sm" role="group" aria-label="Group by">
			<span class="text-muted-foreground">Group by</span>
			{#each GROUP_BY as g (g.id)}
				<Button
					variant={by === g.id ? 'secondary' : 'ghost'}
					size="sm"
					aria-pressed={by === g.id}
					data-testid="group-{g.id}"
					onclick={() => setBy(g.id)}>{g.label}</Button
				>
			{/each}
		</div>
		<label class="flex items-center gap-1 text-sm">
			<HintTerm text={LEVEL_HINT}>Levels</HintTerm>
			<Input
				numeric
				class="w-14"
				inputmode="numeric"
				aria-label="Lowest level"
				placeholder="1"
				data-testid="level-min"
				aria-invalid={minText.trim() !== '' && range.min === undefined}
				value={minText}
				oninput={(e) => {
					minText = e.currentTarget.value;
					later({ [MIN]: minText.trim() });
				}}
			/>
			<span class="text-muted-foreground">to</span>
			<Input
				numeric
				class="w-14"
				inputmode="numeric"
				aria-label="Highest level"
				placeholder="any"
				data-testid="level-max"
				aria-invalid={maxText.trim() !== '' && range.max === undefined}
				value={maxText}
				oninput={(e) => {
					maxText = e.currentTarget.value;
					later({ [MAX]: maxText.trim() });
				}}
			/>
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
			<ErrorState what="bosses" error={store.error} onretry={() => void store.load(true)} />
		{:else if !store.list}
			<LoadingState label="bosses" />
		{:else}
			<SplitPane storageKey="touchstone.split.bosses" autoWidth={760} bind:collapsed bind:detailOpen detailTitle={selectedBoss?.name ?? 'Bosses'}>
				{#snippet left()}
					<div class="bg-card h-full overflow-auto rounded-md border" data-testid="boss-groups">
						{#if groups.length === 0}
							<EmptyState {...listEmpty('bosses', filtered)} testid="list-empty">
								{#if filtered}
									<Button variant="outline" size="sm" data-testid="list-empty-clear" onclick={clearFilters}>Clear filters</Button>
								{/if}
							</EmptyState>
						{:else}
							<table class="w-full text-sm">
								<thead class="bg-card sticky top-0 z-10">
									<tr class="text-muted-foreground border-b text-xs">
										<th class="px-2 py-1 text-left font-medium">Boss</th>
										<th class="px-2 py-1 text-right font-medium"><HintTerm text={LEVEL_HINT}>Level</HintTerm></th>
										<th class="px-2 py-1 text-right font-medium"><HintTerm text="The magic level a weapon needs to hit it">Magic</HintTerm></th>
										<th class="px-2 py-1 text-right font-medium">AC/DR</th>
										<th class="px-2 py-1 text-right font-medium">HP</th>
										<th class="px-2 py-1 text-right font-medium"><HintTerm text={DAMAGE_HINT}>Damage</HintTerm></th>
										<th class="px-2 py-1 text-right font-medium">Exp</th>
										<th class="px-2 py-1 text-left font-medium">Drops</th>
									</tr>
								</thead>
								{#each groups as g (g.key)}
									<tbody data-testid="boss-group">
										<tr class="bg-muted/60 border-b">
											<th colspan="8" scope="colgroup" class="px-2 py-1 text-left">
												<span class="font-semibold" data-testid="group-title">{g.title}</span>
												<span class="text-muted-foreground ml-2 text-xs font-normal">{g.sub}</span>
											</th>
										</tr>
										{#each g.bosses as b (b.number)}
											{@const drops = sortedDrops(b)}
											<tr
												class="hover:bg-muted/50 cursor-pointer border-b align-top last:border-b-0 {b.number === selected ? 'bg-accent' : ''}"
												aria-selected={b.number === selected}
												data-testid="boss-row"
												onclick={() => pick(b)}
											>
												<td class="px-2 py-1">
													<Button
														variant="link"
														class="{INLINE_LINK_CLASS} text-foreground font-medium"
														data-testid="boss-name"
														onclick={(e: MouseEvent) => {
															e.stopPropagation();
															pick(b);
														}}>{b.name}</Button
													>
													<div class="text-muted-foreground text-xs">
														{by === 'level' ? b.area : b.room_name}{#if b.regen_hours > 0}, every {b.regen_hours}h{/if}{#if b.undead}, undead{/if}
													</div>
												</td>
												<td class="num px-2 py-1 text-right">{b.level}</td>
												<td
													class="num px-2 py-1 text-right {b.magic > 0 ? `font-semibold ${toneClass('warning')}` : 'text-muted-foreground'}"
													data-testid="boss-magic"
												>
													{#if b.magic > 0}
														<HintTerm text={magicHint(b.magic)}>{magicText(b.magic)}</HintTerm>
													{:else}
														{magicText(b.magic)}
													{/if}
												</td>
												<td class="num px-2 py-1 text-right whitespace-nowrap">{b.ac}/{b.dr}</td>
												<td class="num px-2 py-1 text-right">{b.hp.toLocaleString('en-US')}</td>
												<td class="num px-2 py-1 text-right">{b.damage.toLocaleString('en-US')}</td>
												<td class="num px-2 py-1 text-right">{expText(b.exp)}</td>
												<td class="text-muted-foreground px-2 py-1 text-xs">
													{#if drops.length}
														{drops.slice(0, 3).map(dropText).join(', ')}{drops.length > 3 ? `, +${drops.length - 3} more` : ''}
													{:else}
														-
													{/if}
												</td>
											</tr>
										{/each}
									</tbody>
								{/each}
							</table>
						{/if}
					</div>
				{/snippet}
				{#snippet right()}
					{#if selected !== undefined}
						<div class="h-full min-h-0 overflow-auto" data-testid="boss-detail">
							<RecordView slug="monsters" number={selected} mode="panel" />
						</div>
					{:else}
						<div class="bg-card h-full rounded-md border"><EmptyState {...pickOne('boss')} /></div>
					{/if}
				{/snippet}
			</SplitPane>
		{/if}
	</div>
</div>
