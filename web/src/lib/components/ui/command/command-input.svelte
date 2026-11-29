<script lang="ts">
	import { Command as CommandPrimitive } from "bits-ui";
	import SearchIcon from "@lucide/svelte/icons/search";
	import { cn } from "$lib/utils.js";

	let {
		ref = $bindable(null),
		value = $bindable(""),
		class: className,
		...restProps
	}: CommandPrimitive.InputProps = $props();
</script>

<div data-slot="command-input-wrapper" class="flex h-10 items-center gap-2 border-b px-3">
	<SearchIcon class="text-muted-foreground size-4 shrink-0" />
	<CommandPrimitive.Input
		bind:ref
		bind:value
		data-slot="command-input"
		class={cn(
			"placeholder:text-muted-foreground h-10 w-full bg-transparent text-sm outline-none",
			className
		)}
		{...restProps}
	/>
</div>
