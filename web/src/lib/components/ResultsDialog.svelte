<script lang="ts">
	// MME's Results window as a dialog: a list of lines, each opening the record it names (an item, spell,
	// monster or shop on its own page, a room on the Rooms page).
	import { goto } from '$app/navigation';
	import type { RefTarget } from '$lib/detail';
	import { dialogs } from '$lib/dialogs.svelte';
	import { pathForTarget } from '$lib/follow';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { INLINE_LINK_CLASS } from './detail/view';

	async function follow(t: RefTarget) {
		const to = await pathForTarget(t);
		if (!to) return;
		dialogs.closeResults();
		void goto(to);
	}
</script>

<Dialog.Root open={dialogs.results !== undefined} onOpenChange={(o) => !o && dialogs.closeResults()}>
	<Dialog.Content class="max-h-[80vh] max-w-2xl gap-2 p-4" data-testid="results-dialog" aria-describedby={undefined}>
		{#if dialogs.results}
			{@const r = dialogs.results}
			<Dialog.Title data-testid="results-title">{r.title}</Dialog.Title>
			<div class="min-h-0 flex-1 overflow-auto rounded-md border">
				<table class="w-full text-sm" data-testid="results-table">
					{#if r.columns}
						<thead class="bg-muted text-muted-foreground sticky top-0 text-left text-xs">
							<tr>{#each r.columns as c (c)}<th class="px-2 py-1 font-medium">{c}</th>{/each}</tr>
						</thead>
					{/if}
					<tbody>
						{#each r.rows as row, i (i)}
							<tr class="hover:bg-accent border-t" data-testid="results-row">
								{#each row.cells as cell, k (k)}
									<td class="px-2 py-1">
										{#if k === 0 && row.link && r.columns === undefined}
											<Button variant="link" class="{INLINE_LINK_CLASS} text-left" onclick={() => follow(row.link!)}>{cell}</Button>
										{:else if row.link && r.columns && k === row.cells.length - 1}
											<Button variant="link" class="{INLINE_LINK_CLASS} text-left" onclick={() => follow(row.link!)}>{cell}</Button>
										{:else}
											{cell}
										{/if}
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<div class="flex justify-end">
				<Button size="sm" variant="outline" onclick={() => dialogs.closeResults()} data-testid="results-close">Close</Button>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
