<script lang="ts">
	import { groupRows, type Pane } from '$lib/detail';
	import CompareTable from './CompareTable.svelte';
	import DetailSection from './DetailSection.svelte';
	import FactTable from './FactTable.svelte';
	import LinesTable from './LinesTable.svelte';
	import type { DetailContext } from './view';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();

	const groups = $derived(groupRows(pane.rows));
</script>

{#each groups as g (g.title)}
	<DetailSection testid="pane-group" title={g.title}>
		<!-- groupRows keeps one kind per group, so a row's place here is its place among the stock lines. -->
		<FactTable
			rows={g.rows}
			onMenu={g.rows[0]?.kind === 'shop_line' ? (index) => ctx.onMenu?.({ part: 'shopLine', index }) : undefined}
		/>
	</DetailSection>
{/each}
{#if pane.lines?.length}
	<LinesTable lines={pane.lines} {ctx} />
{/if}
{#each pane.item?.compare ?? [] as block (block.slot)}
	<CompareTable {block} />
{/each}
