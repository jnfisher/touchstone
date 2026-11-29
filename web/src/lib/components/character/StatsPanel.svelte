<script lang="ts">
	import { boxNumber, STAT_NAMES } from '$lib/character';
	import type { CharacterStore } from '$lib/character.svelte';
	import { api } from '$lib/api';
	import { capNote, capOf, parseStat, statCapsClient, type StatCaps } from '$lib/statcaps';
	import { Input } from '$lib/components/ui/input';
	import { HintTerm } from '$lib/components/ui/hint';

	let { store }: { store: CharacterStore } = $props();
	const doc = $derived(store.doc);
	const ev = $derived(store.evaluated);
	const cps = $derived(ev?.cps);

	function setStat(i: number, input: HTMLInputElement) {
		const n = parseStat(input.value, capOf(caps, i));
		store.edit((d) => (d.stats[i] = n));
		// a value past the training maximum was cut: the box shows what was kept
		if (n !== boxNumber(input.value)) input.value = String(n);
	}

	// Under the Quicksilver rules a stat can be trained past the race maximum, to a soft cap and 30 points beyond.
	let quicksilver = $state(false);
	let caps = $state.raw<StatCaps>();
	$effect(() => {
		let live = true;
		api
			.info()
			.then((i) => {
				if (live) quicksilver = i.profile?.name === 'quicksilver';
			})
			.catch(() => {});
		return () => (live = false);
	});
	$effect(() => {
		const race = doc.race;
		if (!quicksilver || race === null) {
			caps = undefined;
			return;
		}
		const ctl = new AbortController();
		statCapsClient
			.caps(race, ctl.signal)
			.then((c) => (caps = c))
			.catch(() => {
				if (!ctl.signal.aborted) caps = undefined;
			});
		return () => ctl.abort();
	});
</script>

<!-- A container: the panel is a narrow column beside the sheet on a desktop and the full width on a phone, so its
     own width decides the layout, not the window's. Narrowest (the sheet's second column in a 1280 px window is
     some 200 px): a stat's cost and Quicksilver range share a line under the stat. Wider: the cost has a column
     and the range a line under the boxes; wider still, the range has a column too. Nothing scrolls sideways or
     sits on its neighbour: the Total column takes what is left, and a bonus that does not fit beside its total
     goes under it. -->
<div class="@container">
	<div
		class="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1.5 text-sm @3xs:grid-cols-[auto_auto_minmax(0,1fr)_auto] @3xs:gap-x-3 {caps?.soft_caps
			? '@md:grid-cols-[auto_auto_minmax(0,1fr)_auto_auto]'
			: ''}"
		data-testid="char-stats"
	>
		<span></span><span class="text-muted-foreground text-xs">Base</span>
		<span class="text-muted-foreground text-xs"><HintTerm text="With bless and gear">Total</HintTerm></span>
		<span class="text-muted-foreground hidden text-right text-xs @3xs:block"><HintTerm text="Character points this stat costs">CP</HintTerm></span>
		{#if caps?.soft_caps}<span class="text-muted-foreground hidden text-xs @md:block">Quicksilver range</span>{/if}
		{#each STAT_NAMES as name, i (name)}
			<span class="text-muted-foreground whitespace-nowrap">{ev?.stat_labels[i] ?? `${name}:`}</span>
			<Input
				type="text"
				numeric
				inputmode="numeric"
				aria-label={name}
				value={doc.stats[i]}
				oninput={(e) => setStat(i, e.currentTarget)}
				data-testid="char-stat-{i}"
				class="w-14"
			/>
			<span class="tabular-nums" data-testid="char-stat-value-{i}">
				{ev ? ev.stat_values[i] : ''}
				{#if ev && ev.stat_bonus[i] !== 0}
					<span class="text-muted-foreground text-xs whitespace-nowrap">({ev.stat_bonus[i] > 0 ? '+' : ''}{ev.stat_bonus[i]})</span>
				{/if}
			</span>
			<!-- narrowest: one line under the stat, the cost with its unit because its heading is not shown; from
			     there up `contents` makes the two its children cells of the grid. With neither to show the line is
			     left out, but the cost's cell stays for the wider layouts. -->
			<span class="text-muted-foreground col-span-full -mt-1 {cps || caps?.soft_caps ? 'flex' : 'hidden'} flex-wrap gap-x-2 text-xs @3xs:contents">
				<span class="whitespace-nowrap tabular-nums @3xs:text-right" data-testid="char-stat-cp-{i}"
					>{#if cps}<span class="mr-1 @3xs:hidden">CP</span>{cps.stat_costs[i]}{/if}</span
				>
				{#if caps?.soft_caps}
					<span class="@3xs:col-span-3 @3xs:col-start-2 @3xs:-mt-1 @md:col-span-1 @md:col-start-auto @md:mt-0" data-testid="char-stat-cap-{i}"
						>{capNote(capOf(caps, i))}</span
					>
				{/if}
			</span>
		{/each}
	</div>
	{#if cps}
		<dl class="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm" data-testid="char-cps">
			<dt class="text-muted-foreground">Total CP cost</dt><dd class="tabular-nums">{cps.total_cost}</dd>
			{#if cps.used !== null}
				<dt class="text-muted-foreground">CP used</dt><dd class="tabular-nums">{cps.used}</dd>
				<dt class="text-muted-foreground">CP available</dt><dd class="tabular-nums">{cps.avail}</dd>
				<dt class="text-muted-foreground">Level required</dt><dd class="tabular-nums">{cps.level_required}</dd>
			{/if}
			{#if cps.exp_kind === 'a_lot'}
				<dt class="text-muted-foreground">Exp required</dt><dd>a lot</dd>
			{:else if cps.exp_kind === 'value'}
				<dt class="text-muted-foreground">Exp required</dt><dd class="tabular-nums">{cps.exp}</dd>
			{/if}
		</dl>
		{#if cps.error_text}<p class="text-destructive mt-1 text-xs">{cps.error_text}</p>{/if}
	{/if}
</div>
