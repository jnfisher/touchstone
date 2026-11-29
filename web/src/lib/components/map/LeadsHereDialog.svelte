<script lang="ts">
	// cmdMapLeadsHere_Click's results window in the shared grid: a row per room, spell or monster that gets you to the
	// room, each opening its record.
	import type { ColDef } from 'ag-grid-community';
	import DataGrid from '$lib/grid/DataGrid.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import type { LeadRow, LeadsHere } from '$lib/map';

	let {
		result,
		onpick,
		onclose
	}: { result: LeadsHere | null; onpick: (r: LeadRow) => void; onclose: () => void } = $props();
	const cols: ColDef<LeadRow>[] = [{ colId: 'text', headerName: 'Result', field: 'text', flex: 1 }];
	const rows = $derived(result?.rows ?? []);
</script>

<Dialog.Root open onOpenChange={(o) => !o && onclose()}>
	<Dialog.Content class="h-[70dvh] max-w-2xl gap-2 p-4" data-testid="leads-dialog" aria-describedby={undefined}>
		<Dialog.Title data-testid="leads-caption">{result?.caption ?? 'What Leads Here?'}</Dialog.Title>
		{#if !result || result.nothing || rows.length === 0}
			<p class="text-sm" data-testid="leads-nothing">Nothing.</p>
		{:else}
			<div class="min-h-0 flex-1">
				<DataGrid
					{rows}
					columnDefs={cols}
					getRowId={(r: LeadRow) => r.kind + r.tag + r.text}
					selectedId={undefined}
					storageKey="map-leads-here"
					onSelect={onpick}
				/>
			</div>
		{/if}
		<div class="flex justify-end">
			<Button size="sm" variant="outline" onclick={onclose} data-testid="leads-close">Close</Button>
		</div>
	</Dialog.Content>
</Dialog.Root>
