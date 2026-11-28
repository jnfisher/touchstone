<script lang="ts" module>
	import { Select as SelectPrimitive } from "bits-ui";
	import type { WithoutChild } from "$lib/utils.js";

	export type SelectTriggerSize = "default" | "sm";
	export type SelectTriggerProps = WithoutChild<SelectPrimitive.TriggerProps> & {
		size?: SelectTriggerSize;
	};
</script>

<script lang="ts">
	import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
	import { cn } from "$lib/utils.js";

	let {
		ref = $bindable(null),
		size = "default",
		class: className,
		children,
		...restProps
	}: SelectTriggerProps = $props();
</script>

<SelectPrimitive.Trigger
	bind:ref
	data-slot="select-trigger"
	data-size={size}
	class={cn(
		"border-input bg-background flex h-8 w-full min-w-0 items-center justify-between gap-1.5 rounded-md border px-2 text-sm whitespace-nowrap outline-none dark:bg-input/30",
		"data-[size=sm]:h-7 data-[size=sm]:text-xs",
		"aria-invalid:border-destructive",
		"focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3",
		"disabled:cursor-not-allowed disabled:opacity-50",
		className
	)}
	{...restProps}
>
	{@render children?.()}
	<ChevronDownIcon class="text-muted-foreground pointer-events-none size-4 shrink-0" />
</SelectPrimitive.Trigger>
