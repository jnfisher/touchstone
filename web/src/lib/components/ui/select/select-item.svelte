<script lang="ts">
	import { Select as SelectPrimitive } from "bits-ui";
	import CheckIcon from "@lucide/svelte/icons/check";
	import { cn, type WithoutChild } from "$lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		value,
		label,
		children: childrenProp,
		...restProps
	}: WithoutChild<SelectPrimitive.ItemProps> = $props();
</script>

<SelectPrimitive.Item
	bind:ref
	{value}
	{label}
	data-slot="select-item"
	class={cn(
		"data-highlighted:bg-accent data-highlighted:text-accent-foreground relative flex w-full cursor-default items-center justify-between gap-2 rounded-sm px-2 py-1 text-sm outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50",
		className
	)}
	{...restProps}
>
	{#snippet children({ selected, highlighted })}
		{#if childrenProp}
			{@render childrenProp({ selected, highlighted })}
		{:else}
			<span class="min-w-0 truncate">{label || value}</span>
		{/if}
		<!-- Kept in the row when unselected so the labels of a list do not shift as the choice moves. -->
		<CheckIcon class={cn("size-4 shrink-0", !selected && "invisible")} />
	{/snippet}
</SelectPrimitive.Item>
