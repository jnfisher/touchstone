<script lang="ts">
	import type { NamedRef } from '$lib/detail';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { betweenRows, spellTarget, type AttackRow } from '$lib/monsterdetail';
	import RecordLink from '../RecordLink.svelte';

	let {
		attacks,
		between,
		oncounters
	}: {
		attacks: AttackRow[];
		between: ReturnType<typeof betweenRows>;
		/** `tag` is what the counters lookup reads a cast level from, as on the pane's spell lines. */
		oncounters: (spell: number, tag: string) => void;
	} = $props();

	const KIND_BADGE: Partial<Record<AttackRow['kind'], string>> = { rob: 'Rob', spell: 'Spell' };
</script>

{#snippet spellLink(spell: NamedRef, tag: string)}
	<RecordLink target={spellTarget(spell.number)}>{spell.name}</RecordLink>
	<Button variant="ghost" size="sm" data-testid="monster-counters" onclick={() => oncounters(spell.number, tag)}>Counters</Button>
{/snippet}

{#if attacks.length}
	<table data-testid="monster-attacks" class="mb-2 w-full">
		<thead>
			<tr class="text-muted-foreground text-xs">
				<th class="py-0.5 pr-2 text-left font-medium">Attack</th>
				<th class="px-2 py-0.5 text-right font-medium">Chance</th>
				<th class="px-2 py-0.5 text-right font-medium">Damage</th>
				<th class="px-2 py-0.5 text-right font-medium">Accuracy</th>
				<th class="px-2 py-0.5 text-right font-medium">Energy</th>
				<th class="py-0.5 pl-2 text-left font-medium">Effect</th>
			</tr>
		</thead>
		<tbody>
			{#each attacks as a, i (i)}
				<tr class="border-t align-top first:border-t-0">
					<td class="py-0.5 pr-2 break-words">
						{a.name}
						{#if KIND_BADGE[a.kind]}
							<Badge variant="outline" class="ml-1">{KIND_BADGE[a.kind]}</Badge>
						{/if}
					</td>
					<td class="num px-2 py-0.5 whitespace-nowrap">{a.chance}</td>
					<td class="num px-2 py-0.5 whitespace-nowrap">{a.damage}</td>
					<td class="num px-2 py-0.5 whitespace-nowrap">{a.accuracy}</td>
					<td class="num px-2 py-0.5 whitespace-nowrap">{a.energy}</td>
					<td class="py-0.5 pl-2 break-words">
						{#if a.spell}
							<div>
								{@render spellLink(a.spell, `${a.spell.number}@${a.level}`)}
								<span class="text-muted-foreground">level <span class="num">{a.level}</span></span>
								{a.effect}
							</div>
						{/if}
						{#if a.hitSpell}
							<div>
								<span class="text-muted-foreground">On hit:</span>
								{@render spellLink(a.hitSpell.spell, String(a.hitSpell.spell.number))}
								{a.hitSpell.effect}
							</div>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}

{#if between.length}
	<h5 class="text-muted-foreground mb-0.5 text-xs font-medium">Between rounds</h5>
	<table data-testid="monster-between-rounds" class="mb-2 w-full">
		<thead>
			<tr class="text-muted-foreground text-xs">
				<th class="py-0.5 pr-2 text-right font-medium">Chance</th>
				<th class="px-2 py-0.5 text-left font-medium">Spell</th>
				<th class="py-0.5 pl-2 text-left font-medium">Effect</th>
			</tr>
		</thead>
		<tbody>
			{#each between as b, i (i)}
				<tr class="border-t align-top first:border-t-0">
					<td class="num py-0.5 pr-2 whitespace-nowrap">{b.chance}</td>
					<td class="px-2 py-0.5 break-words">
						{@render spellLink(b.spell, `${b.spell.number}@${b.level}`)}
						<span class="text-muted-foreground">level <span class="num">{b.level}</span></span>
					</td>
					<td class="py-0.5 pl-2 break-words">{b.effect}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}
