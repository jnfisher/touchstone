<script lang="ts">
	import { Command as CommandPrimitive } from "bits-ui";
	import type { Snippet } from "svelte";
	import type { WithoutChildrenOrChild } from "$lib/utils.js";

	let {
		ref = $bindable(null),
		heading,
		children,
		...restProps
	}: WithoutChildrenOrChild<CommandPrimitive.GroupProps> & {
		heading?: string;
		children?: Snippet;
	} = $props();
</script>

<CommandPrimitive.Group bind:ref data-slot="command-group" {...restProps}>
	{#if heading}
		<CommandPrimitive.GroupHeading
			data-slot="command-group-heading"
			class="text-muted-foreground px-2 py-1 text-xs font-medium"
		>
			{heading}
		</CommandPrimitive.GroupHeading>
	{/if}
	<CommandPrimitive.GroupItems data-slot="command-group-items">
		{@render children?.()}
	</CommandPrimitive.GroupItems>
</CommandPrimitive.Group>
