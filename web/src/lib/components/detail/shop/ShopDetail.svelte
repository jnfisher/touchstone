<script lang="ts">
	import { ErrorState } from '$lib/components/state';
	import { untrack } from 'svelte';
	import { api, type ShopPrices } from '$lib/api';
	import { getCharacterStore } from '$lib/character.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import type { Pane } from '$lib/detail';
	import { itemSlug } from '$lib/detail';
	import { shopView } from '$lib/explorer-state.svelte';
	import { characterCharm, clampCharm, effectiveCharm, stockRows, trainingRows } from '$lib/shopdetail';
	import DetailSection from '../DetailSection.svelte';
	import GenericBody from '../GenericBody.svelte';
	import RecordLink from '../RecordLink.svelte';
	import type { DetailContext } from '../view';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();

	const store = getCharacterStore();
	const mine = $derived(characterCharm(store.evaluated));
	const charm = $derived(effectiveCharm(shopView.charm, mine));

	let prices = $state.raw<ShopPrices>();
	let error = $state<string>();
	// Answers can arrive out of order while the Charm is being typed; only the last request counts.
	let ticket = 0;

	// The context is a new object whenever any part of it changes; only the record matters here.
	const number = $derived(ctx.number);

	$effect(() => {
		const n = number;
		const c = charm;
		const mineTicket = ++ticket;
		// Typing a Charm fires a request per digit, so a change to the shown prices waits for a pause;
		// a record's first prices are asked for at once.
		const timer = setTimeout(
			() => {
				api
					.shopPrices(n, c)
					.then((p) => {
						if (mineTicket !== ticket) return;
						prices = p;
						error = undefined;
					})
					.catch((e) => {
						if (mineTicket !== ticket) return;
						// the prices on show are those of another Charm than the box now holds
						prices = undefined;
						error = e instanceof Error ? e.message : String(e);
					});
			},
			untrack(() => prices?.shop === n) ? 150 : 0
		);
		return () => clearTimeout(timer);
	});

	// The shop's typed stock names its items without a tab, so the tab comes from the cached items table.
	let slugs = $state.raw<Map<number, 'weapons' | 'armour' | 'items'>>(new Map());
	$effect(() => {
		let live = true;
		void api
			.table('items')
			.then((items) => {
				if (live) slugs = new Map(items.map((it) => [it.number, itemSlug(it)]));
			})
			.catch(() => {});
		return () => (live = false);
	});

	// Prices of another record are not this record's.
	const current = $derived(prices && prices.shop === number ? prices : undefined);
	const stock = $derived(current && !current.training ? stockRows(current) : []);
	const training = $derived(current?.training ? trainingRows(current) : []);
</script>

<div data-testid="shop-detail">
	{#if !pane.shop}
		<GenericBody {pane} {ctx} />
	{:else}
		{#if error}
			<ErrorState what="the prices" {error} pose="none" />
		{/if}
		{#if pane.shop.stock.length > 0 || stock.length > 0}
			<!-- The pane lists the same slots as the prices, so its count stands in until they arrive. -->
			<DetailSection title="Stock" count={current ? stock.length : pane.shop.stock.length}>
				<div class="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5" data-testid="shop-controls">
					<label class="flex items-center gap-2">
						<span>Charm</span>
						<Input
							numeric
							type="number"
							min={0}
							max={999}
							value={charm}
							oninput={(e) => (shopView.charm = clampCharm(e.currentTarget.valueAsNumber))}
							data-testid="charm"
							class="w-20"
						/>
					</label>
					{#if mine > 0 && shopView.charm !== undefined && shopView.charm !== mine}
						<Button variant="link" size="sm" data-testid="charm-mine" onclick={() => (shopView.charm = undefined)}>
							Use my Charm ({mine})
						</Button>
					{/if}
					{#if current?.buy_note}
						<span class="text-muted-foreground" data-testid="charm-note">{current.buy_note}</span>
					{/if}
					{#if current?.sell_note}
						<span class="text-muted-foreground" data-testid="charm-sell-note">{current.sell_note}</span>
					{/if}
				</div>
				{#if stock.length > 0}
					<div class="overflow-x-auto">
					<table class="w-full" data-testid="price-table">
						<thead>
							<tr class="text-muted-foreground text-xs">
								<th class="py-0.5 pr-2 text-left font-medium">Item</th>
								<th class="px-2 py-0.5 text-right font-medium">In stock</th>
								<th class="px-2 py-0.5 text-left font-medium">Restocks</th>
								<th class="px-2 py-0.5 text-right font-medium">Buy</th>
								<th class="py-0.5 pl-2 text-right font-medium">Sell</th>
							</tr>
						</thead>
						<tbody>
							{#each stock as r, i (i)}
								{@const section = slugs.get(r.item)}
								<tr class="border-t align-top">
									<td class="py-0.5 pr-2 break-words">
										{#if section}
											<RecordLink target={{ table: 'items', number: r.item, section }}>{r.name}</RecordLink>
										{:else}
											<span>{r.name}</span>
										{/if}
									</td>
									<td class="num px-2 py-0.5 text-right">{r.max}</td>
									<td class="px-2 py-0.5 break-words">{r.regen}</td>
									<td class="num px-2 py-0.5 text-right">
										{r.buy}
										{#if r.buyFull}<div class="text-muted-foreground text-xs">{r.buyFull}</div>{/if}
									</td>
									<td class="num py-0.5 pl-2 text-right">
										{r.sell}
										{#if r.sellFull}<div class="text-muted-foreground text-xs">{r.sellFull}</div>{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
					</div>
				{/if}
			</DetailSection>
		{/if}
		{#if training.length > 0}
			<DetailSection title="Training">
				<div class="overflow-x-auto">
				<table class="w-full" data-testid="shop-training">
					<thead>
						<tr class="text-muted-foreground text-xs">
							<th class="py-0.5 pr-2 text-left font-medium">Level</th>
							<th class="py-0.5 pl-2 text-right font-medium">Cost</th>
						</tr>
					</thead>
					<tbody>
						{#each training as r (r.level)}
							<tr class="border-t">
								<td class="num py-0.5 pr-2 text-left">{r.level}</td>
								<td class="num py-0.5 pl-2 text-right">{r.cost}</td>
							</tr>
						{/each}
					</tbody>
				</table>
				</div>
			</DetailSection>
		{/if}
	{/if}
</div>
