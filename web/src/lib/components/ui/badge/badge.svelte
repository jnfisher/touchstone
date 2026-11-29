<script lang="ts" module>
	import { type VariantProps, tv } from "tailwind-variants";
	import type { HTMLAnchorAttributes } from "svelte/elements";
	import { cn, type WithElementRef } from "$lib/utils.js";

	// The streak marks what is selected or best; the four semantic colours carry meaning and are never
	// used as decoration (docs/ui-overhaul.md, "Direction").
	// A tint is mixed with --card, not laid over whatever is behind the badge: over --muted a see-through
	// tint took light-theme text to 3.7:1. Light mixes less colour in than dark, because its text sits closer
	// to the 4.5:1 line; tokens.test.ts reads these mixes and checks every one.
	export const badgeVariants = tv({
		base: "inline-flex h-5 shrink-0 items-center gap-1 rounded-md border px-1.5 text-xs font-medium whitespace-nowrap [&_svg]:pointer-events-none [&_svg]:size-3",
		variants: {
			variant: {
				default: "bg-muted text-foreground border-transparent",
				outline: "text-muted-foreground",
				streak: "bg-[color-mix(in_oklab,var(--primary)_10%,var(--card))] dark:bg-[color-mix(in_oklab,var(--primary)_15%,var(--card))] text-primary border-primary/40",
				positive: "bg-[color-mix(in_oklab,var(--positive)_10%,var(--card))] dark:bg-[color-mix(in_oklab,var(--positive)_15%,var(--card))] text-positive border-transparent",
				destructive: "bg-[color-mix(in_oklab,var(--destructive)_10%,var(--card))] dark:bg-[color-mix(in_oklab,var(--destructive)_15%,var(--card))] text-destructive border-transparent",
				info: "bg-[color-mix(in_oklab,var(--info)_10%,var(--card))] dark:bg-[color-mix(in_oklab,var(--info)_15%,var(--card))] text-info border-transparent",
				warning: "bg-[color-mix(in_oklab,var(--warning)_10%,var(--card))] dark:bg-[color-mix(in_oklab,var(--warning)_15%,var(--card))] text-warning border-transparent",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	});

	export type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

	export type BadgeProps = WithElementRef<HTMLAnchorAttributes> & {
		variant?: BadgeVariant;
	};
</script>

<script lang="ts">
	let {
		ref = $bindable(null),
		href,
		class: className,
		variant = "default",
		children,
		...restProps
	}: BadgeProps = $props();
</script>

<svelte:element
	this={href ? "a" : "span"}
	bind:this={ref}
	data-slot="badge"
	{href}
	class={cn(
		badgeVariants({ variant }),
		href && "focus-visible:border-ring focus-visible:ring-ring/50 outline-none focus-visible:ring-3",
		className
	)}
	{...restProps}
>
	{@render children?.()}
</svelte:element>
