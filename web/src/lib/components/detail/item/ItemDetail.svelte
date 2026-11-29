<script lang="ts">
	import type { NamedRef, Pane, Requirement, Tone } from '$lib/detail';
	import { Badge } from '$lib/components/ui/badge';
	import {
		castRows,
		damageHeading,
		damageRows,
		flagChips,
		propertyRows,
		usableNote
	} from '$lib/itemdetail';
	// Each part by its file: the folder's index loads DetailView, which loads this body.
	import ChipList from '../ChipList.svelte';
	import CompareTable from '../CompareTable.svelte';
	import DetailSection from '../DetailSection.svelte';
	import FactTable from '../FactTable.svelte';
	import GenericBody from '../GenericBody.svelte';
	import RecordLink from '../RecordLink.svelte';
	import RequirementList from '../RequirementList.svelte';
	import { recordHref } from '../links';
	import { badgeVariant, type DetailContext } from '../view';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();

	type Chip = { label: string; href?: string; tone?: Tone; target?: { table: 'spells'; number: number; section: 'spells' } };

	const item = $derived(pane.item);
	const usable = $derived(item ? usableNote(item) : undefined);

	/** Green only for the character's own class or race, and only when the item allows it. */
	function own(req: Requirement | undefined, name: string): Tone | undefined {
		return req?.met === true && req.have === name ? 'positive' : undefined;
	}

	const restrictions = $derived.by(() => {
		if (!item) return [];
		const cls = item.requirements.find((r) => r.id === 'class');
		const race = item.requirements.find((r) => r.id === 'race');
		const classChip = (c: NamedRef): Chip => ({ label: c.name, href: recordHref('classes', c.number), tone: own(cls, c.name) });
		const rows: { label: string; chips: Chip[] }[] = [
			{ label: 'Classes', chips: item.classes.map(classChip) },
			{ label: 'Also usable by', chips: item.class_ok.map(classChip) },
			{
				label: 'Races',
				chips: item.races.map((r) => ({ label: r.name, href: recordHref('races', r.number), tone: own(race, r.name) }))
			},
			{
				label: 'Negates',
				chips: item.negates.map((s) => ({
					label: s.name,
					target: { table: 'spells' as const, number: s.number, section: 'spells' as const }
				}))
			}
		];
		return rows.filter((r) => r.chips.length > 0);
	});
	const casts = $derived(item ? castRows(item) : []);
	const properties = $derived(item ? propertyRows(item) : []);
	const flags = $derived(item ? flagChips(item).map((label) => ({ label })) : []);
</script>

<div data-testid="item-detail">
	{#if !item}
		<GenericBody {pane} {ctx} />
	{:else}
		{#if pane.description}
			<p data-testid="item-description" class="text-muted-foreground mb-3 italic">{pane.description}</p>
		{/if}
		{#if usable}
			<div class="mb-2">
				<Badge variant={badgeVariant(usable.tone)} data-testid="item-usable">{usable.label}</Badge>
			</div>
		{/if}
		{#if item.requirements.length}
			<DetailSection title="Requirements">
				<RequirementList requirements={item.requirements} />
			</DetailSection>
		{/if}
		{#if item.compare.length}
			<DetailSection title="Compared with what you wear">
				{#each item.compare as block (block.slot)}
					<CompareTable {block} />
				{/each}
			</DetailSection>
		{/if}
		{#if item.damage}
			<div data-testid="item-damage">
				<DetailSection title={damageHeading(item.damage)}>
					<FactTable rows={damageRows(item.damage).map((r) => ({ label: r.label, value: r.value, numeric: true }))} />
				</DetailSection>
			</div>
		{/if}
		{#if item.abilities.length}
			<div data-testid="item-abilities">
				<DetailSection title="Abilities">
					<ChipList items={item.abilities.map((a) => ({ label: a.text }))} />
				</DetailSection>
			</div>
		{/if}
		{#if casts.length}
			<DetailSection title="Casts">
				<div class="overflow-x-auto">
				<table data-testid="item-casts" class="w-full">
					<thead>
						<tr class="text-muted-foreground text-xs">
							<th class="py-0.5 pr-2 text-left font-medium">Spell</th>
							<th class="px-2 py-0.5 text-right font-medium">Chance</th>
							<th class="py-0.5 pl-2 text-left font-medium">Effect</th>
						</tr>
					</thead>
					<tbody>
						{#each casts as c, i (i)}
							<tr class="border-t">
								<td class="py-0.5 pr-2 break-words">
									<RecordLink target={{ table: 'spells', number: c.spell.number, section: 'spells' }}>{c.spell.name}</RecordLink>
								</td>
								<td class="num px-2 py-0.5 whitespace-nowrap">{c.chance}</td>
								<td class="py-0.5 pl-2 break-words">{c.effect}</td>
							</tr>
						{/each}
					</tbody>
				</table>
				</div>
			</DetailSection>
		{/if}
		{#if restrictions.length}
			<div data-testid="item-restrictions">
				<DetailSection title="Restrictions">
					<dl class="grid grid-cols-[max-content_minmax(0,1fr)] items-start gap-x-3 gap-y-1">
						{#each restrictions as r (r.label)}
							<dt class="text-muted-foreground whitespace-nowrap">{r.label}</dt>
							<dd><ChipList items={r.chips} /></dd>
						{/each}
					</dl>
				</DetailSection>
			</div>
		{/if}
		<div data-testid="item-facts">
			<DetailSection title="Properties">
				<FactTable rows={properties} />
				{#if flags.length}
					<div class="mt-1.5"><ChipList items={flags} /></div>
				{/if}
			</DetailSection>
		</div>
	{/if}
</div>
