<script lang="ts" module>
	import type { HTMLButtonAttributes } from "svelte/elements";
	import { cn, type WithElementRef } from "$lib/utils.js";

	export type ChipProps = WithElementRef<HTMLButtonAttributes, HTMLButtonElement> & {
		/** A facet toggle that is on. Left undefined, the chip is not announced as a toggle. */
		pressed?: boolean;
		/** How many rows the facet holds; shown after the label. */
		count?: number;
		/** Given, the chip becomes a removable pill with its own remove button. */
		onremove?: () => void;
		removeLabel?: string;
	};

	const pillCls =
		"inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap";
	const restCls = "border-border bg-background text-foreground hover:bg-muted";
	const pressedCls = "border-primary bg-primary/15 text-foreground";
	const focusCls = "outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3";
	const disabledCls = "disabled:cursor-not-allowed disabled:opacity-50";
</script>

<script lang="ts">
	import XIcon from "@lucide/svelte/icons/x";

	let {
		ref = $bindable(null),
		pressed,
		count,
		onremove,
		removeLabel = "Remove",
		class: className,
		disabled,
		children,
		...restProps
	}: ChipProps = $props();

	function remove(event: MouseEvent) {
		// The pill may sit inside something clickable (a row, a popover trigger); removing it is not that click.
		event.stopPropagation();
		onremove?.();
	}
</script>

{#snippet label()}
	{@render children?.()}
	{#if count !== undefined}
		<span data-slot="chip-count" class="num text-muted-foreground">{count}</span>
	{/if}
{/snippet}

{#if onremove}
	<span data-slot="chip" class={cn(pillCls, "pr-1", pressed ? pressedCls : restCls, className)}>
		<button
			bind:this={ref}
			type="button"
			data-slot="chip-label"
			aria-pressed={pressed}
			{disabled}
			class={cn("inline-flex items-center gap-1.5 rounded-full border border-transparent", focusCls, disabledCls)}
			{...restProps}
		>
			{@render label()}
		</button>
		<button
			type="button"
			data-slot="chip-remove"
			aria-label={removeLabel}
			{disabled}
			onclick={remove}
			class={cn(
				"text-muted-foreground hover:text-foreground inline-flex size-5 items-center justify-center rounded-full border border-transparent",
				focusCls,
				disabledCls
			)}
		>
			<XIcon class="size-3" />
		</button>
	</span>
{:else}
	<button
		bind:this={ref}
		type="button"
		data-slot="chip"
		aria-pressed={pressed}
		{disabled}
		class={cn(pillCls, pressed ? pressedCls : restCls, focusCls, disabledCls, className)}
		{...restProps}
	>
		{@render label()}
	</button>
{/if}
