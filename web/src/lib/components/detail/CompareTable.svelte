<script lang="ts">
	import type { CompareBlock } from '$lib/detail';
	import FactTable from './FactTable.svelte';
	import { compareVerdict, signed } from './view';

	let { block }: { block: CompareBlock } = $props();

	const KIND_LABEL = { weapon_type: 'Weapon type', armour_type: 'Armour type', slot: 'Slot' } as const;
	const VERDICT_CLASS = { better: 'text-positive', worse: 'text-destructive', same: '' } as const;
	const changes = $derived(block.changes.map((c) => ({ label: c.label || 'Other', value: c.text })));
</script>

<section data-testid="pane-compare" class="mb-4">
	<h4 class="text-muted-foreground mb-1 text-[11px] font-medium tracking-wide uppercase">vs {block.against.name}</h4>
	<div class="overflow-x-auto">
	<table class="mb-2 w-full">
		<thead>
			<tr class="text-muted-foreground text-xs">
				<th class="py-0.5 pr-2 text-left font-medium"></th>
				<th class="px-2 py-0.5 text-right font-medium">Worn</th>
				<th class="px-2 py-0.5 text-right font-medium">This</th>
				<th class="py-0.5 pl-2 text-right font-medium">Change</th>
			</tr>
		</thead>
		<tbody>
			{#each block.stats as s (s.id)}
				<tr class="border-t">
					<td class="text-muted-foreground py-0.5 pr-2">{s.label}</td>
					<td class="num px-2 py-0.5">{s.before}</td>
					<td class="num px-2 py-0.5">{s.after}</td>
					<td class="num py-0.5 pl-2 {VERDICT_CLASS[compareVerdict(s.id, s.diff)]}">{signed(s.diff)}</td>
				</tr>
			{/each}
			{#each block.kinds as k (k.id)}
				<tr class="border-t">
					<td class="text-muted-foreground py-0.5 pr-2">{KIND_LABEL[k.id]}</td>
					<td class="px-2 py-0.5 text-right">{k.before}</td>
					<td class="px-2 py-0.5 text-right">{k.after}</td>
					<td class="py-0.5 pl-2"></td>
				</tr>
			{/each}
		</tbody>
	</table>
	</div>
	{#if changes.length}
		<FactTable rows={changes} />
	{/if}
</section>
