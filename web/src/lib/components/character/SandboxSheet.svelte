<script lang="ts">
	// The Sandbox as a character sheet, laid out like a realm character's: header, tiles, then sections with
	// the gear first. The five editing panels are placed here as they are.
	import { confirmer } from '$lib/confirm.svelte';
	import type { ClassRec, Item, Race } from '$lib/api';
	import { getActiveCharacter, type CharacterStore } from '$lib/character.svelte';
	import { StatTiles } from '$lib/components/detail';
	import { Button } from '$lib/components/ui/button';
	import { carriedRows, sheetTiles } from '$lib/sheet';
	import BlessPanel from './BlessPanel.svelte';
	import DerivedPanel from './DerivedPanel.svelte';
	import IdentityPanel from './IdentityPanel.svelte';
	import QuestPanel from './QuestPanel.svelte';
	import SandboxGear from './SandboxGear.svelte';
	import SheetHeader from './SheetHeader.svelte';
	import SheetPlanner from './SheetPlanner.svelte';
	import SheetSection from './SheetSection.svelte';
	import SheetSpells from './SheetSpells.svelte';
	import StatsPanel from './StatsPanel.svelte';
	import VitalsPanel from './VitalsPanel.svelte';

	let { store, classes, races, items }: { store: CharacterStore; classes: ClassRec[]; races: Race[]; items: Item[] } = $props();

	// closed at first: a plan is a server search, and most visits do not want one
	let plannerOpen = $state(false);
	const active = getActiveCharacter();
	const doc = $derived(store.doc);
	// a stored character pads learned_spells with zeros to 100 entries
	const learned = $derived(store.doc.learned_spells.filter((n) => n > 0));
	const line = $derived.by(() => {
		if (doc.class === null || doc.race === null) return 'Pick a class and race';
		const race = races.find((r) => r.number === doc.race)?.name ?? `Race ${doc.race}`;
		const cls = classes.find((c) => c.number === doc.class)?.name ?? `Class ${doc.class}`;
		return `${race} ${cls}, level ${doc.level}`;
	});
	const names = $derived(new Map(items.map((i) => [i.number, i.name])));
	const carried = $derived(carriedRows(doc, (n) => names.get(n)));

	async function clearCarried() {
		const ok = await confirmer.ask({ title: 'Clear the carried and stashed items?', confirmLabel: 'Clear', destructive: true });
		if (!ok) return;
		store.edit((d) => {
			d.carried = [];
			d.stash = [];
		});
	}
</script>

<div data-testid="sandbox-sheet" class="flex flex-col gap-3">
	<SheetHeader
		name={doc.name || 'Unnamed character'}
		{line}
		kind="sandbox"
		active={active.choice.kind === 'sandbox'}
		onActive={() => active.select({ kind: 'sandbox' })}
	/>
	<StatTiles tiles={store.evaluated ? sheetTiles(store.evaluated) : []} />

	<div class="grid items-start gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
		<div class="flex min-w-0 flex-col gap-3">
			<SheetSection title="Character" testid="sheet-identity"><IdentityPanel {store} {classes} {races} /></SheetSection>
			<SheetSection title="Gear" testid="sheet-gear"><SandboxGear {store} {items} /></SheetSection>
			{#if carried.length}
				<SheetSection title="Carried and stashed" testid="sheet-carried" count={carried.length}>
					{#snippet actions()}
						<Button variant="outline" size="sm" data-testid="carried-clear" onclick={clearCarried}>Clear</Button>
					{/snippet}
					<p class="text-muted-foreground mb-2 text-xs">From an imported inventory. Carried items count for weight and abilities.</p>
					<ul data-testid="carried-rows" class="text-sm">
						{#each carried as r, i (i)}
							<li class="flex items-center gap-2 border-b py-0.5 last:border-b-0">
								<span data-item={r.item}>{r.name}</span>
								{#if r.where === 'stash'}<span class="text-muted-foreground text-xs">stashed</span>{/if}
								<span class="num ml-auto">{r.qty}</span>
							</li>
						{/each}
					</ul>
				</SheetSection>
			{/if}
		</div>
		<div class="flex min-w-0 flex-col gap-3">
			<SheetSection title="Stats" testid="sheet-stats"><StatsPanel {store} /></SheetSection>
			<SheetSection title="Vitals" testid="sheet-vitals"><VitalsPanel {store} /></SheetSection>
			<SheetSection title="Bless" testid="sheet-bless"><BlessPanel {store} /></SheetSection>
			<SheetSection title="Quests" testid="sheet-quests"><QuestPanel {store} /></SheetSection>
		</div>
	</div>

	<SheetSection title="Gear Planner" testid="sheet-planner" collapsible bind:open={plannerOpen}>
		<SheetPlanner who={{ kind: 'sandbox' }} />
	</SheetSection>

	<SheetSection title="Spells" testid="sheet-spells" count={learned.length}>
		<SheetSpells doc={store.doc} learned={learned.map((number) => ({ number }))} chars={store} />
	</SheetSection>

	<SheetSection title="All numbers" testid="sheet-derived" collapsible open={false}><DerivedPanel ev={store.evaluated} /></SheetSection>
</div>
