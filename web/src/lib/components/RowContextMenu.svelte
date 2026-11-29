<script lang="ts">
	// MME's right-click menu for a list row: one component for every list. The page works out the items
	// (`buildMenu`) for the row under the pointer and runs the chosen one; this renders them with the
	// shadcn ContextMenu and shows the short message an action returns as a toast.
	import type { Snippet } from 'svelte';
	import * as ContextMenu from '$lib/components/ui/context-menu';
	import { notify } from '$lib/notify';
	import type { ActionId, MenuItem } from '$lib/contextmenu';

	let {
		items,
		onAction,
		onBefore,
		children
	}: {
		items: MenuItem[];
		/** Runs an item; resolves to a message to show, if any. */
		onAction: (id: ActionId) => Promise<string | undefined>;
		/** The pointer is about to open a menu: forget the previous row (the row under it sets its own). */
		onBefore?: () => void;
		children: Snippet;
	} = $props();

	let open = $state(false);

	async function run(id: ActionId) {
		try {
			const msg = await onAction(id);
			if (msg) notify.info(msg);
		} catch (e) {
			notify.error(e instanceof Error ? e.message : String(e));
		}
	}
</script>

<ContextMenu.Root bind:open>
	<ContextMenu.Trigger class="block h-full min-h-0 w-full" oncontextmenucapture={() => onBefore?.()}>
		{@render children()}
	</ContextMenu.Trigger>
	<!-- a right-click on nothing (the headings, a gap) has no menu in MME; the items arrive just after the event opens it -->
	{#if items.length}
	<ContextMenu.Content data-testid="row-menu">
		{#each items as it (it.id)}
			<ContextMenu.Item disabled={!!it.disabled} onSelect={() => void run(it.id)} data-testid="menu-{it.id}">
				{#if it.disabled}
					<!-- a hover tip would not show on a touch screen or a keyboard walk of the menu -->
					<span class="flex flex-col">
						<span>{it.label}</span>
						<span class="text-muted-foreground text-xs">{it.disabled}</span>
					</span>
				{:else}
					{it.label}
				{/if}
			</ContextMenu.Item>
		{/each}
	</ContextMenu.Content>
	{/if}
</ContextMenu.Root>
