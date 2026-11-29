<script lang="ts">
	import type { Pane } from '$lib/detail';
	import { Badge } from '$lib/components/ui/badge';
	import { spellFacts, startLevel, usableNote } from '$lib/spelldetail';
	// Each part by its file: the folder's index loads DetailView, which loads this body.
	import ChipList from '../ChipList.svelte';
	import DetailSection from '../DetailSection.svelte';
	import FactTable from '../FactTable.svelte';
	import GenericBody from '../GenericBody.svelte';
	import { recordHref } from '../links';
	import { badgeVariant, type DetailContext } from '../view';
	import SpellLevel from './SpellLevel.svelte';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();

	const spell = $derived(pane.spell);
	const usable = $derived(spell ? usableNote(spell) : undefined);
	const facts = $derived(spell ? spellFacts(spell) : []);
</script>

<div data-testid="spell-detail">
	{#if !spell}
		<GenericBody {pane} {ctx} />
	{:else}
		{#if usable}
			<div class="mb-2">
				<Badge variant={badgeVariant(usable.tone)} data-testid="spell-usable">{usable.label}</Badge>
			</div>
		{/if}
		{#if facts.length}
			<div data-testid="spell-facts">
				<DetailSection title="Details">
					<FactTable rows={facts} />
				</DetailSection>
			</div>
		{/if}
		{#if spell.classes.length}
			<div data-testid="spell-classes">
				<DetailSection title="Classes">
					<ChipList items={spell.classes.map((c) => ({ label: c.name, href: recordHref('classes', c.number) }))} />
				</DetailSection>
			</div>
		{/if}
		{#if spell.abilities.length}
			<div data-testid="spell-abilities">
				<DetailSection title="Abilities">
					<ChipList items={spell.abilities.map((a) => ({ label: a.text }))} />
				</DetailSection>
			</div>
		{/if}
		<DetailSection title="At caster level">
			{#key ctx.number}
				<SpellLevel number={ctx.number} start={startLevel(spell)} />
			{/key}
		</DetailSection>
	{/if}
</div>
