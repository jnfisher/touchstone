<script lang="ts" module>
	import type { HTMLInputAttributes } from "svelte/elements";
	import { cn, type WithElementRef } from "$lib/utils.js";

	export type InputProps = WithElementRef<HTMLInputAttributes, HTMLInputElement> & {
		/** A box that holds a number: mono, tabular figures, right-aligned, like every number in a list. */
		numeric?: boolean;
	};
</script>

<script lang="ts">
	let {
		ref = $bindable(null),
		value = $bindable(),
		numeric = false,
		class: className,
		...restProps
	}: InputProps = $props();
</script>

<input
	bind:this={ref}
	data-slot="input"
	class={cn(
		"border-input bg-background placeholder:text-muted-foreground aria-invalid:border-destructive h-8 w-full min-w-0 rounded-md border px-2 text-sm outline-none dark:bg-muted/50",
		"focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3",
		"disabled:cursor-not-allowed disabled:opacity-50",
		numeric && "num",
		className
	)}
	bind:value
	{...restProps}
/>
