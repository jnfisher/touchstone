<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import type { CompareKind } from '$lib/compare';
	import { recordHref } from '$lib/components/detail/links';
	import type { SideTable } from '$lib/sidebyside';

	let {
		kind,
		table,
		diffOnly,
		onunpin,
		onbaseline
	}: {
		kind: CompareKind;
		table: SideTable;
		diffOnly: boolean;
		onunpin: (n: number) => void;
		onbaseline: (n: number) => void;
	} = $props();
</script>

<div class="overflow-x-auto">
	<table class="w-full border-collapse text-sm" data-testid="compare-table">
		<thead>
			<tr>
				<th scope="col" class="bg-card sticky left-0 z-10 border-b p-2 text-left"><span class="sr-only">Value</span></th>
				{#each table.columns as col, i (col.number)}
					<th
						scope="col"
						class="min-w-36 border-b p-2 text-left align-top font-normal"
						data-testid="compare-column"
						data-number={col.number}
					>
						{#if col.missing}
							<div class="font-semibold">{col.name}</div>
							<div class="text-muted-foreground text-xs">Not in this database</div>
						{:else}
							<a
								href={recordHref(kind, col.number)}
								data-testid="compare-name"
								class="text-info font-semibold hover:underline">{col.name}</a
							>
						{/if}
						<div class="mt-1 flex flex-wrap items-center gap-1">
							{#if i === 0}
								<Badge variant="outline">Baseline</Badge>
							{:else}
								<Button variant="ghost" size="sm" data-testid="compare-baseline" onclick={() => onbaseline(col.number)}>
									Make baseline
								</Button>
							{/if}
							<Button variant="ghost" size="sm" data-testid="compare-unpin" onclick={() => onunpin(col.number)}>Unpin</Button>
						</div>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each table.rows as row (row.id)}
				{#if !(diffOnly && row.same)}
					<tr data-row={row.id} class="border-b {row.same ? 'text-muted-foreground' : ''}">
						<th scope="row" class="bg-card sticky left-0 z-10 p-2 text-left font-medium">{row.label}</th>
						{#each row.cells as cell, i (i)}
							<td class="p-2 {row.numeric ? 'text-right' : ''}">
								<span
									class={[row.numeric && 'num', cell.best && 'text-primary font-semibold']}
									data-best={cell.best ? 'true' : undefined}>{cell.text}</span
								>
								{#if cell.diff}
									<span class="num text-muted-foreground text-xs">{cell.diff}</span>
								{/if}
							</td>
						{/each}
					</tr>
				{/if}
			{/each}
		</tbody>
	</table>
</div>
