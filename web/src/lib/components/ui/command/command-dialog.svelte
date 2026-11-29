<script lang="ts">
	import type { Command as CommandPrimitive, Dialog as DialogPrimitive } from "bits-ui";
	import type { Snippet } from "svelte";
	import type { WithoutChildrenOrChild } from "$lib/utils.js";
	import * as Dialog from "../dialog/index.js";
	import Command from "./command.svelte";

	let {
		open = $bindable(false),
		ref = $bindable(null),
		value = $bindable(""),
		title = "Search",
		description = "Search every record",
		onOpenChange,
		onOpenChangeComplete,
		portalProps,
		children,
		...restProps
	}: WithoutChildrenOrChild<DialogPrimitive.RootProps> &
		WithoutChildrenOrChild<CommandPrimitive.RootProps> & {
			title?: string;
			description?: string;
			portalProps?: WithoutChildrenOrChild<DialogPrimitive.PortalProps>;
			children?: Snippet;
		} = $props();
</script>

<Dialog.Root bind:open {onOpenChange} {onOpenChangeComplete}>
	<Dialog.Content data-slot="command-dialog" class="max-w-xl overflow-hidden p-0" {portalProps}>
		<!-- A dialog needs a name and a description for screen readers; the palette shows neither. -->
		<Dialog.Title class="sr-only">{title}</Dialog.Title>
		<Dialog.Description class="sr-only">{description}</Dialog.Description>
		<Command bind:ref bind:value {...restProps}>
			{@render children?.()}
		</Command>
	</Dialog.Content>
</Dialog.Root>
