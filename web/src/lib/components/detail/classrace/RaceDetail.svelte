<script lang="ts">
	import type { Pane } from '$lib/detail';
	import ChipList from '../ChipList.svelte';
	import DetailSection from '../DetailSection.svelte';
	import GenericBody from '../GenericBody.svelte';
	import type { DetailContext } from '../view';
	import BuildSection from './BuildSection.svelte';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();
</script>

<div data-testid="race-detail">
	{#if !pane.race}
		<GenericBody {pane} {ctx} />
	{:else}
		<DetailSection title="Stats">
			<div class="overflow-x-auto">
			<table class="w-full" data-testid="race-stats">
				<thead>
					<tr class="text-muted-foreground text-xs">
						<th class="py-0.5 pr-2 text-left font-medium">Stat</th>
						<th class="px-2 py-0.5 text-right font-medium">Min</th>
						<th class="py-0.5 pl-2 text-right font-medium">Max</th>
					</tr>
				</thead>
				<tbody>
					{#each pane.race.stats as s (s.id)}
						<tr class="border-t">
							<td class="py-0.5 pr-2">{s.label}</td>
							<td class="num px-2 py-0.5 text-right">{s.min}</td>
							<td class="num py-0.5 pl-2 text-right">{s.max}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			</div>
		</DetailSection>
		{#if pane.race.abilities.length > 0}
			<DetailSection title="Abilities" testid="race-abilities">
				<ChipList items={pane.race.abilities.map((a) => ({ label: a.text }))} />
			</DetailSection>
		{/if}
		<BuildSection kind="race" number={ctx.number} />
	{/if}
</div>
