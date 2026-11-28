<script lang="ts" module>
	import type { HTMLTextareaAttributes } from "svelte/elements";
	import { cn, type WithElementRef } from "$lib/utils.js";

	export type TextareaProps = WithElementRef<HTMLTextareaAttributes, HTMLTextAreaElement>;
</script>

<script lang="ts">
	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		...restProps
	}: TextareaProps = $props();
</script>

<textarea
	bind:this={ref}
	data-slot="textarea"
	class={cn(
		"border-input bg-background placeholder:text-muted-foreground aria-invalid:border-destructive min-h-16 w-full min-w-0 rounded-md border px-2 py-1.5 text-sm outline-none dark:bg-input/30",
		"focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3",
		"disabled:cursor-not-allowed disabled:opacity-50",
		className
	)}
	bind:value
	{...restProps}
></textarea>
