<script lang="ts">
	// What fits one slot, from the Armour or Weapons list asked for this character with "vs worn": the same
	// rows and differences the lists show. In the Sandbox a row can be worn from here.
	import { EmptyState, ErrorState, LoadingState } from '$lib/components/state';
	import { onMount } from 'svelte';
	import { EQUIP_SLOTS, type CharacterDoc } from '$lib/character';
	import { evaluateClient, type EvalTable } from '$lib/evaluate';
	import { recordPath } from '$lib/recordurl';
	import { candidates, SLOT_FILTER, slotRequest } from '$lib/sheet';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Switch } from '$lib/components/ui/switch';

	let {
		index,
		doc,
		worn,
		editable,
		minItemLevel = 0,
		onpick
	}: {
		/** The equipment slot; not `slot`, which Svelte keeps for its legacy slot attribute. */
		index: number;
		doc: CharacterDoc | undefined;
		worn: number;
		editable: boolean;
		minItemLevel?: number;
		onpick: (item: number) => void;
	} = $props();

	const LIMIT = 60;
	const ready = $derived(doc !== undefined && doc.class !== null && doc.race !== null);
	const label = $derived(EQUIP_SLOTS[index]?.label ?? `Slot ${index}`);
	let table = $state.raw<EvalTable>();
	let error = $state<string>();
	const tab = $derived<'weapons' | 'armour'>(SLOT_FILTER[index] === null ? 'weapons' : 'armour');
	let query = $state('');
	let upgradesOnly = $state(false);

	// The popover is rebuilt each time it opens, so one request per opening is enough.
	onMount(() => {
		if (!ready || !doc) return;
		const ctl = new AbortController();
		const req = slotRequest(index, $state.snapshot(doc) as CharacterDoc, minItemLevel);
		evaluateClient
			.evaluate(req.tab, req.body, ctl.signal)
			.then((t) => (table = t))
			.catch((e: unknown) => {
				if (!ctl.signal.aborted) error = e instanceof Error ? e.message : String(e);
			});
		return () => ctl.abort();
	});

	const read = $derived(table ? candidates(table, worn) : undefined);
	const passed = $derived.by(() => {
		const words = query.toLowerCase().split(/\s+/).filter(Boolean);
		return (read?.rows ?? []).filter((r) => (!upgradesOnly || r.upgrade) && words.every((w) => r.name.toLowerCase().includes(w)));
	});
	const shown = $derived(passed.slice(0, LIMIT));
	// With nothing to hide, clearing the name filter or the switch would bring nothing back.
	const hidden = $derived((read?.rows.length ?? 0) > 0);
	const listHref = $derived(SLOT_FILTER[index] === null ? '/weapons' : `/armour?slot=${SLOT_FILTER[index]}`);
</script>

<div data-testid="slot-candidates" class="flex flex-col gap-2 text-sm">
	{#if !ready}
		<p class="text-muted-foreground">Pick a class and race to see what fits here.</p>
	{:else}
		<div class="flex flex-wrap items-baseline gap-x-2">
			<span class="font-medium">{label}</span>
			{#if read}<span class="text-muted-foreground text-xs" data-testid="slot-against">compared with {read.against}</span>{/if}
		</div>
		<div class="flex items-center gap-3">
			<Input bind:value={query} placeholder="Filter by name" aria-label="Filter by name" data-testid="slot-search" class="h-7 flex-1" />
			<label class="flex shrink-0 items-center gap-1.5 text-xs">
				<Switch bind:checked={upgradesOnly} data-testid="slot-upgrades" /> Upgrades only
			</label>
		</div>
		{#if editable && worn > 0}
			<div><Button variant="outline" size="sm" data-testid="slot-clear" onclick={() => onpick(0)}>Take off</Button></div>
		{/if}
		{#if error}
			<ErrorState inline {error} />
		{:else if !read}
			<LoadingState shape="inline" verb="Looking up" label="what fits" testid="slot-loading" />
		{:else if shown.length === 0}
			<EmptyState size="sm" pose="none" testid="slot-empty" title={hidden ? 'Nothing matches' : 'Nothing this character can use fits here.'} text={hidden ? 'Clear the name filter or the upgrades switch.' : undefined} />
		{:else}
			<ul data-testid="slot-rows" class="max-h-80 overflow-y-auto">
				{#each shown as r (r.number)}
					<li data-testid="slot-row-{r.number}" class="flex items-center gap-2 border-b py-1 last:border-b-0">
						<div class="min-w-0 flex-1">
							<div class="flex items-center gap-1.5">
								<a href={recordPath(tab, r.number)} data-item={r.number} class="text-info truncate hover:underline">{r.name}</a>
								{#if r.worn}<Badge variant="streak">worn</Badge>{/if}
							</div>
							{#if r.deltas.length}
								<div class="num flex flex-wrap gap-x-2 text-left text-xs">
									{#each r.deltas as d (d.id)}
										<span class={d.verdict === 'better' ? 'text-positive' : 'text-destructive'}>{d.label} {d.text}</span>
									{/each}
								</div>
							{/if}
						</div>
						{#if editable && !r.worn}
							<Button size="sm" variant="outline" data-testid="slot-wear-{r.number}" onclick={() => onpick(r.number)}>Wear</Button>
						{/if}
					</li>
				{/each}
			</ul>
			{#if passed.length > LIMIT}
				<p class="text-muted-foreground text-xs">{passed.length - LIMIT} more: narrow the filter or open the full list.</p>
			{/if}
		{/if}
		<div><Button variant="link" size="sm" class="px-0" href={listHref} data-testid="slot-open-list">Open the full list</Button></div>
	{/if}
</div>
