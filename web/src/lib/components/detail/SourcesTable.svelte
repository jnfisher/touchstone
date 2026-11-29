<script lang="ts">
	import type { RefTarget, Source, SourceGroup } from '$lib/detail';
	import { Badge } from '$lib/components/ui/badge';
	import DetailSection from './DetailSection.svelte';
	import RecordLink from './RecordLink.svelte';
	import { DEFAULT_SOURCE_TITLES, RELATION_LABEL, chanceText, groupSources } from './view';

	let {
		sources,
		titles,
		heading = 'Where it is found',
		onLink,
		onMenu
	}: {
		sources: Source[];
		/** The kind's names for the groups (an item's monsters are its drops). */
		titles?: Partial<Record<SourceGroup, string>>;
		heading?: string;
		/** `index` is the source's position, which is also its row in `pane.references`. */
		onLink?: (t: RefTarget, index: number) => void;
		onMenu?: (index: number) => void;
	} = $props();

	const groups = $derived(groupSources(sources));
</script>

{#if sources.length}
	<div data-testid="detail-sources">
		{#if heading}
			<h4 class="text-muted-foreground mb-2 text-[11px] font-medium tracking-wide uppercase">{heading}</h4>
		{/if}
		{#each groups as g (g.group)}
			<DetailSection testid="sources-{g.group}" title={titles?.[g.group] ?? DEFAULT_SOURCE_TITLES[g.group]} count={g.rows.length}>
				<div class="overflow-x-auto">
				<table class="w-full">
					{#if g.group === 'shops'}
						<thead>
							<tr class="text-muted-foreground text-xs">
								<th class="py-0.5 pr-2 text-left font-medium"></th>
								<th class="w-14 px-2 py-0.5 font-medium"></th>
								<th class="px-2 py-0.5 text-right font-medium">Buy</th>
								<th class="py-0.5 pl-2 text-right font-medium">Sell</th>
							</tr>
						</thead>
					{/if}
					<tbody>
						{#each g.rows as { source: s, index } (index)}
							<tr class="border-t first:border-t-0" oncontextmenu={() => onMenu?.(index)}>
								<td class="py-0.5 pr-2 break-words">
									<RecordLink target={s.target} onLink={onLink ? (t) => onLink(t, index) : undefined}>{s.label}</RecordLink>
									{#if s.relation}
										<Badge variant="outline" class="ml-1">{RELATION_LABEL[s.relation]}</Badge>
									{/if}
									{#if s.via}
										<span class="text-muted-foreground ml-1">in {s.via}</span>
									{/if}
									{#if s.note}
										<span class="text-muted-foreground ml-1">{s.note}</span>
									{/if}
								</td>
								<td class="num w-14 px-2 py-0.5 whitespace-nowrap">{chanceText(s.chance)}</td>
								{#if g.group === 'shops'}
									<td class="num px-2 py-0.5 whitespace-nowrap">{s.buy ?? ''}</td>
									<td class="num py-0.5 pl-2 whitespace-nowrap">{s.sell ?? ''}</td>
								{/if}
							</tr>
						{/each}
					</tbody>
				</table>
				</div>
			</DetailSection>
		{/each}
	</div>
{/if}
