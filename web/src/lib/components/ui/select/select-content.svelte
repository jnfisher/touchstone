<script lang="ts">
	import { Select as SelectPrimitive } from "bits-ui";
	import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
	import ChevronUpIcon from "@lucide/svelte/icons/chevron-up";
	import { cn, type WithoutChild } from "$lib/utils.js";

	let {
		ref = $bindable(null),
		sideOffset = 4,
		portalProps,
		class: className,
		children,
		...restProps
	}: WithoutChild<SelectPrimitive.ContentProps> & {
		portalProps?: SelectPrimitive.PortalProps;
	} = $props();
</script>

<SelectPrimitive.Portal {...portalProps}>
	<SelectPrimitive.Content
		bind:ref
		{sideOffset}
		data-slot="select-content"
		class={cn(
			"bg-popover text-popover-foreground z-50 max-h-(--bits-select-content-available-height) min-w-(--bits-select-anchor-width) overflow-y-auto rounded-md border p-1 shadow-md",
			className
		)}
		{...restProps}
	>
		<SelectPrimitive.ScrollUpButton
			data-slot="select-scroll-up-button"
			class="text-muted-foreground flex cursor-default items-center justify-center py-0.5"
		>
			<ChevronUpIcon class="size-4" />
		</SelectPrimitive.ScrollUpButton>
		<SelectPrimitive.Viewport data-slot="select-viewport">
			{@render children?.()}
		</SelectPrimitive.Viewport>
		<SelectPrimitive.ScrollDownButton
			data-slot="select-scroll-down-button"
			class="text-muted-foreground flex cursor-default items-center justify-center py-0.5"
		>
			<ChevronDownIcon class="size-4" />
		</SelectPrimitive.ScrollDownButton>
	</SelectPrimitive.Content>
</SelectPrimitive.Portal>
