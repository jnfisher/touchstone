<script lang="ts" module>
	import { Select as SelectPrimitive } from "bits-ui";
	import type { SelectTriggerProps, SelectTriggerSize } from "./select-trigger.svelte";

	export type SimpleSelectOption = { value: string; label: string; disabled?: boolean };

	export type SimpleSelectProps = Omit<SelectTriggerProps, "children" | "value" | "disabled"> & {
		/** Values are strings, as bits-ui's are; a caller with numbers converts at the edge. */
		value?: string;
		options: SimpleSelectOption[];
		placeholder?: string;
		disabled?: boolean;
		size?: SelectTriggerSize;
		onValueChange?: (value: string) => void;
	};
</script>

<script lang="ts">
	import Content from "./select-content.svelte";
	import Item from "./select-item.svelte";
	import Trigger from "./select-trigger.svelte";

	let {
		ref = $bindable(null),
		value = $bindable(""),
		options,
		placeholder = "",
		disabled = false,
		size = "default",
		class: className,
		onValueChange,
		...restProps
	}: SimpleSelectProps = $props();

	const selected = $derived(options.find((option) => option.value === value));
</script>

<!-- `items` lets a closed trigger pick by typing, as a native select does. -->
<SelectPrimitive.Root type="single" bind:value items={options} {disabled} {onValueChange}>
	<Trigger bind:ref {size} class={className} {...restProps}>
		{#if selected}
			<span data-slot="select-value" class="min-w-0 truncate">{selected.label}</span>
		{:else}
			<span data-slot="select-value" class="text-muted-foreground min-w-0 truncate">{placeholder}</span>
		{/if}
	</Trigger>
	<Content>
		<!-- Unkeyed: a caller's list may repeat a value, as a native select's options may. -->
		{#each options as option}
			<Item value={option.value} label={option.label} disabled={option.disabled} />
		{/each}
	</Content>
</SelectPrimitive.Root>
