<script lang="ts">
	import type { Pane } from '$lib/detail';
	import { createMenuActions } from '$lib/menuactions.svelte';
	import {
		attackRows,
		betweenRows,
		calcLines,
		damageRows,
		itemTarget,
		itemTargets,
		monsterFacts,
		monsterTarget,
		spellTarget
	} from '$lib/monsterdetail';
	import { openRoute } from '$lib/routeactions.svelte';
	import ChipList from '../ChipList.svelte';
	import DetailSection from '../DetailSection.svelte';
	import FactTable from '../FactTable.svelte';
	import LinesTable from '../LinesTable.svelte';
	import RecordLink from '../RecordLink.svelte';
	import { chanceText, toneClass, type DetailContext } from '../view';
	import AttackTable from './AttackTable.svelte';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();

	const m = $derived(pane.monster);
	const map = $derived(itemTargets(pane.lines ?? []));
	const attacks = $derived(m ? attackRows(m) : []);
	const between = $derived(m ? betweenRows(m) : []);
	const damage = $derived(m ? damageRows(m) : []);
	const calc = $derived(calcLines(pane.lines ?? []));

	// The menu and the route address a line by its place in `pane.lines`, not in the calculated subset;
	// without a host route handler (the record page) the view opens the route itself.
	const lineCtx: DetailContext = $derived({
		...ctx,
		onMenu: (e) => ctx.onMenu?.(e.part === 'line' ? { ...e, index: calc.index[e.index] ?? e.index } : e),
		onRoute: ctx.onRoute ?? ((alt) => void openRoute({ monster: ctx.number, alt }))
	});

	// The body outlives the record it shows (the host swaps the pane under it), so the note is tied to
	// the record: cleared when the reader leaves it, or it would be there again on their return.
	const number = $derived(ctx.number);
	let note = $state('');
	$effect(() => {
		void number;
		note = '';
	});

	async function oncounters(spell: number, tag: string) {
		const asked = number;
		let text: string;
		try {
			const out = await createMenuActions().run('findCounters', {
				list: 'monsterDetail',
				number: asked,
				line: { kind: 'spell', number: spell, tag }
			});
			text = out ?? '';
		} catch (e) {
			// as the action row and the context menu do: a failed lookup says so instead of doing nothing
			text = e instanceof Error ? e.message : String(e);
		}
		// an answer that arrives after the reader moved on belongs to no record on screen
		if (asked === number) note = text;
	}
</script>

<div data-testid="monster-detail">
	{#if m}
		{#if attacks.length || between.length || damage.length}
			<DetailSection title="Attacks" testid="monster-attacks-section">
				<AttackTable {attacks} {between} {oncounters} />
				{#if damage.length}
					<div class="overflow-x-auto">
					<table data-testid="monster-damage-in" class="w-full">
						<thead>
							<tr class="text-muted-foreground text-xs">
								<th class="py-0.5 pr-2 text-left font-medium">Damage / round</th>
								<th class="px-2 py-0.5 text-right font-medium">Average</th>
								<th class="px-2 py-0.5 text-right font-medium">Max</th>
								<th class="py-0.5 pl-2"></th>
							</tr>
						</thead>
						<tbody>
							{#each damage as d (d.versus)}
								<tr class="border-t align-top first:border-t-0">
									<td class="py-0.5 pr-2">{d.label}</td>
									<td class="num px-2 py-0.5 whitespace-nowrap {toneClass(d.tone)}">{d.avg}</td>
									<td class="num px-2 py-0.5 whitespace-nowrap {toneClass(d.tone)}">{d.max}</td>
									<td class="text-muted-foreground py-0.5 pl-2 text-xs break-words">{d.note}</td>
								</tr>
							{/each}
						</tbody>
					</table>
					</div>
				{/if}
			</DetailSection>
		{/if}

		<DetailSection title="Details">
			<div data-testid="monster-facts">
				<FactTable rows={monsterFacts(m)} />
			</div>
			{#if m.weapon || m.create_spell || m.death_spell}
				<dl data-testid="monster-links" class="mt-0.5 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5">
					{#if m.weapon}
						<dt class="text-muted-foreground whitespace-nowrap">Weapon</dt>
						<dd class="break-words">
							<RecordLink target={itemTarget(map, m.weapon.number)} onLink={ctx.onLink}>{m.weapon.name}</RecordLink>
						</dd>
					{/if}
					{#if m.create_spell}
						<dt class="text-muted-foreground whitespace-nowrap">Casts when it appears</dt>
						<dd class="break-words">
							<RecordLink target={spellTarget(m.create_spell.spell.number)}>{m.create_spell.spell.name}</RecordLink>
							<span class="text-muted-foreground">{m.create_spell.effect}</span>
						</dd>
					{/if}
					{#if m.death_spell}
						<dt class="text-muted-foreground whitespace-nowrap">Casts when it dies</dt>
						<dd class="break-words">
							<RecordLink target={spellTarget(m.death_spell.spell.number)}>{m.death_spell.spell.name}</RecordLink>
							<span class="text-muted-foreground">{m.death_spell.effect}</span>
						</dd>
					{/if}
				</dl>
			{/if}
		</DetailSection>

		{#if m.abilities.length || m.guards.length}
			<DetailSection title="Abilities">
				{#if m.abilities.length}
					<div data-testid="monster-abilities">
						<ChipList items={m.abilities.map((a) => ({ label: a.text }))} />
					</div>
				{/if}
				{#if m.guards.length}
					<div data-testid="monster-guards" class="mt-1">
						<div class="text-muted-foreground mb-0.5">Guarded by</div>
						<ChipList items={m.guards.map((g) => ({ label: g.name, target: monsterTarget(g.number) }))} />
					</div>
				{/if}
			</DetailSection>
		{/if}

		{#if m.drops.length}
			<DetailSection title="Drops" count={m.drops.length}>
				<div class="overflow-x-auto">
				<table data-testid="monster-drops" class="w-full">
					<thead>
						<tr class="text-muted-foreground text-xs">
							<th class="py-0.5 pr-2 text-left font-medium">Item</th>
							<th class="py-0.5 pl-2 text-right font-medium">Chance</th>
						</tr>
					</thead>
					<tbody>
						{#each m.drops as d, i (i)}
							<tr class="border-t first:border-t-0">
								<td class="py-0.5 pr-2 break-words">
									<RecordLink target={itemTarget(map, d.item.number)} onLink={ctx.onLink}>{d.item.name}</RecordLink>
								</td>
								<td class="num py-0.5 pl-2 whitespace-nowrap">{chanceText(d.chance)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
				</div>
			</DetailSection>
		{/if}

		<p role="status" data-testid="monster-note" class="text-muted-foreground">{note}</p>
	{/if}

	{#if calc.lines.length}
		<LinesTable lines={calc.lines} ctx={lineCtx} />
	{/if}
</div>
