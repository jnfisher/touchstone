<script lang="ts" module>
	export type SheetSide = "top" | "right" | "bottom" | "left";

	const SIDE_CLASSES: Record<SheetSide, string> = {
		// Capped like the other three sides, or the content's own scrolling never starts and a long sheet runs off screen.
		top: "inset-x-0 top-0 max-h-full border-b",
		right: "inset-y-0 right-0 h-full w-3/4 max-w-sm border-l",
		// Height-capped and rounded: the phone navigation opens from here and must leave the page visible.
		bottom: "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-xl border-t pb-[max(1rem,env(safe-area-inset-bottom))]",
		left: "inset-y-0 left-0 h-full w-3/4 max-w-sm border-r",
	};
</script>

<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import XIcon from "@lucide/svelte/icons/x";
	import type { Snippet } from "svelte";
	import { cn, type WithoutChildrenOrChild } from "$lib/utils.js";
	import SheetOverlay from "./sheet-overlay.svelte";

	let {
		ref = $bindable(null),
		side = "right",
		showClose = true,
		portalProps,
		class: className,
		children,
		...restProps
	}: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
		side?: SheetSide;
		showClose?: boolean;
		portalProps?: WithoutChildrenOrChild<DialogPrimitive.PortalProps>;
		children?: Snippet;
	} = $props();
</script>

<DialogPrimitive.Portal {...portalProps}>
	<SheetOverlay />
	<DialogPrimitive.Content
		bind:ref
		data-slot="sheet-content"
		data-side={side}
		class={cn(
			"bg-popover text-popover-foreground fixed z-50 flex flex-col gap-3 overflow-y-auto p-4 shadow-lg outline-none",
			SIDE_CLASSES[side],
			className
		)}
		{...restProps}
	>
		{@render children?.()}
		{#if showClose}
			<DialogPrimitive.Close
				data-slot="sheet-close"
				aria-label="Close"
				class="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute top-1.5 right-1.5 rounded-sm p-2 outline-none focus-visible:ring-3"
			>
				<XIcon class="size-4" />
			</DialogPrimitive.Close>
		{/if}
	</DialogPrimitive.Content>
</DialogPrimitive.Portal>
