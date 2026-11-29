<script lang="ts">
	// One popover for the whole app: resting the pointer on an item's name (anything marked `data-item`, or the
	// name cell of a grid marked `data-item-rows`) shows the item's numbers, abilities and how it compares with
	// what the active character wears, from the pane's typed fields. Mounted once in the layout; pages only mark
	// their item names.
	import { api, type Item } from '$lib/api';
	import { evalRequest } from '$lib/character';
	import { getCharacterStore } from '$lib/character.svelte';
	import { paneClient, type Pane } from '$lib/detail';
	import { ErrorState, LoadingState } from '$lib/components/state';
	import ItemArt from '$lib/components/ItemArt.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { DEFAULT_FILTER } from '$lib/globalfilter';
	import { hoverSummary } from '$lib/itemdetail';
	import { hoveredItem, itemFacts, placeCard } from '$lib/itemhover';

	/** Long enough that sweeping the pointer across a list shows nothing. */
	const DELAY = 350;
	const WIDTH = 340;

	const character = getCharacterStore();
	let items: Promise<Map<number, Item>> | undefined;
	const panes = new Map<string, Pane>();

	let shown = $state.raw<{ item: Item; pane?: Pane; failed?: boolean }>();
	let pos = $state({ left: 0, top: 0 });
	let card = $state<HTMLDivElement>();
	let anchor: Element | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let ticket = 0;

	const table = () => (items ??= api.table('items').then((all) => new Map(all.map((i) => [i.number, i]))));

	function place() {
		if (!anchor || !card) return;
		const box = (r: DOMRect) => ({ left: r.left, top: r.top, width: r.width, height: r.height });
		// a row of an open pick list: the card goes beside the list
		const list = anchor.closest('[role="listbox"]');
		pos = placeCard(
			box(anchor.getBoundingClientRect()),
			{ width: card.offsetWidth, height: card.offsetHeight },
			{ width: window.innerWidth, height: window.innerHeight },
			list ? box(list.getBoundingClientRect()) : undefined
		);
	}

	function hide() {
		clearTimeout(timer);
		ticket++;
		anchor = undefined;
		shown = undefined;
	}

	async function show(n: number, el: Element) {
		const mine = ++ticket;
		const item = (await table().catch(() => undefined))?.get(n);
		if (mine !== ticket || !item) return;
		anchor = el;
		// the character the rest of the app calls "the character": the comparison is with what it wears
		const body = evalRequest($state.snapshot(character.doc), $state.snapshot(character.options));
		const key = `${n}|${body ? JSON.stringify(body) : ''}`;
		shown = { item, pane: panes.get(key) };
		if (panes.has(key)) return;
		try {
			const pane = await paneClient.pane('items', n, {
				...(body ? { character: body } : {}),
				global_filter: { ...DEFAULT_FILTER, use_character: body !== undefined },
				options: {}
			});
			if (panes.size > 200) panes.clear();
			panes.set(key, pane);
			if (mine === ticket) shown = { item, pane };
		} catch {
			if (mine === ticket) shown = { item, failed: true };
		}
	}

	function over(e: Event) {
		const hit = hoveredItem(e.target as Element | null);
		if (!hit) {
			// off the name: a pending card is dropped and a shown one goes
			clearTimeout(timer);
			if (anchor) hide();
			return;
		}
		if (hit.anchor === anchor) return;
		clearTimeout(timer);
		timer = setTimeout(() => void show(hit.item, hit.anchor), DELAY);
	}

	$effect(() => {
		void shown;
		// after the card has its size (and again when the pane's text makes it taller)
		queueMicrotask(place);
	});

	const facts = $derived(shown ? itemFacts(shown.item) : []);
	const summary = $derived(shown?.pane ? hoverSummary(shown.pane) : undefined);
	const VERDICT_CLASS = { better: 'text-positive', worse: 'text-destructive', same: '' } as const;
</script>

<svelte:document onmouseover={over} onmousedown={hide} onkeydown={hide} />
<svelte:window onscrollcapture={hide} onblur={hide} />

{#if shown}
	<div
		bind:this={card}
		class="bg-popover text-popover-foreground pointer-events-none fixed z-[80] rounded-md border p-3 text-[13px] leading-5 shadow-lg"
		style:left="{pos.left}px"
		style:top="{pos.top}px"
		style:width="{WIDTH}px"
		role="tooltip"
		data-testid="item-hover"
	>
		<div class="mb-1.5 flex items-start gap-3">
			<ItemArt number={shown.item.number} kind={shown.item} size="md" />
			<div class="min-w-0 font-semibold">{shown.item.name} <span class="text-muted-foreground font-normal">({shown.item.number})</span></div>
		</div>
		<dl class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5">
			{#each facts as f (f.label)}
				<dt class="text-muted-foreground">{f.label}</dt>
				<dd class="tabular-nums">{f.value}</dd>
			{/each}
			{#if summary?.damage}
				<dt class="text-muted-foreground">Damage</dt>
				<dd class="tabular-nums">{summary.damage}</dd>
			{/if}
		</dl>
		{#if summary?.abilities.length}
			<div class="mt-1.5 flex flex-wrap gap-1">
				{#each summary.abilities as a, k (k)}
					<Badge variant="outline">{a}</Badge>
				{/each}
			</div>
		{/if}
		{#each summary?.unmet ?? [] as u, k (k)}
			<p class="text-destructive mt-1">{u}</p>
		{/each}
		{#each summary?.compare ?? [] as c, k (k)}
			<div class="text-muted-foreground mt-1.5 text-[11px] font-medium tracking-wide uppercase">vs {c.name}</div>
			<dl class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5">
				{#each c.rows as r, j (j)}
					<dt class="text-muted-foreground">{r.label}</dt>
					<dd class="num text-left {VERDICT_CLASS[r.verdict]}">{r.value}</dd>
				{/each}
			</dl>
		{/each}
		{#if !shown.pane && !shown.failed}
			<LoadingState shape="inline" label="abilities" class="mt-1 text-xs" testid="hover-loading" />
		{:else if shown.failed}
			<ErrorState inline error="The abilities could not be loaded." class="mt-1 text-xs" />
		{/if}
	</div>
{/if}
