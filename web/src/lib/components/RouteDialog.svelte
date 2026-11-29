<script lang="ts">
	// MME's route results window: the caption, then one row per action (and one every 25 steps in between), each opening its room.
	import { goto } from '$app/navigation';
	import { dialogs } from '$lib/dialogs.svelte';
	import { roomPath } from '$lib/recordurl';
	import type { RouteRow } from '$lib/routedialog';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { INLINE_LINK_CLASS } from './detail/view';

	function open(r: RouteRow) {
		const w = dialogs.route;
		dialogs.closeRoute();
		if (w?.onRoom) {
			w.onRoom(r.map, r.room);
			return;
		}
		void goto(roomPath(r.map, r.room));
	}
</script>

<Dialog.Root open={dialogs.route !== undefined} onOpenChange={(o) => !o && dialogs.closeRoute()}>
	<Dialog.Content class="max-h-[80vh] max-w-4xl gap-2 p-4" data-testid="route-dialog" aria-describedby={undefined}>
		{#if dialogs.route}
			{@const w = dialogs.route}
			{#if w.data.message !== null && w.data.rows.length === 0}
				<Dialog.Title class="sr-only">{w.data.caption || 'Route'}</Dialog.Title>
				<p class="text-sm" data-testid="route-message">{w.data.message}</p>
			{:else}
				<Dialog.Title data-testid="route-caption">{w.data.caption}</Dialog.Title>
				<div class="min-h-0 flex-1 overflow-auto rounded-md border">
					<table class="w-full text-sm" data-testid="route-table">
						<thead class="bg-muted text-muted-foreground sticky top-0 text-left text-xs">
							<tr><th class="w-16 px-2 py-1 font-medium">Step</th><th class="px-2 py-1 font-medium">Location</th></tr>
						</thead>
						<tbody>
							{#each w.data.rows as r, i (i)}
								<tr class="hover:bg-accent border-t" data-testid="route-row">
									<td class="px-2 py-1 tabular-nums">{r.step}</td>
									<td class="px-2 py-1">
										<Button variant="link" class="{INLINE_LINK_CLASS} text-left" onclick={() => open(r)}>{r.text}</Button>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
			<div class="flex justify-end">
				<Button size="sm" variant="outline" onclick={() => dialogs.closeRoute()} data-testid="route-close">Close</Button>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
