<script lang="ts">
	import { Switch as SwitchPrimitive } from "bits-ui";
	import { cn, type WithoutChildrenOrChild } from "$lib/utils.js";

	let {
		ref = $bindable(null),
		checked = $bindable(false),
		class: className,
		...restProps
	}: WithoutChildrenOrChild<SwitchPrimitive.RootProps> = $props();
</script>

<SwitchPrimitive.Root
	bind:ref
	bind:checked
	data-slot="switch"
	class={cn(
		"peer inline-flex h-[1.15rem] w-8 shrink-0 items-center rounded-full border border-transparent transition-colors outline-none",
		"data-[state=unchecked]:bg-input data-[state=checked]:bg-primary",
		"focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3",
		"disabled:cursor-not-allowed disabled:opacity-50",
		className
	)}
	{...restProps}
>
	<!-- The track is 2px narrower inside its border than its w-8, so the thumb travels its own width less 2px. -->
	<SwitchPrimitive.Thumb
		data-slot="switch-thumb"
		class="bg-background data-[state=checked]:bg-primary-foreground pointer-events-none block size-4 rounded-full transition-transform data-[state=checked]:translate-x-[calc(100%-2px)] data-[state=unchecked]:translate-x-0"
	/>
</SwitchPrimitive.Root>
