<script lang="ts" module>
	import { type VariantProps, tv } from "tailwind-variants";
	import type { HTMLAnchorAttributes } from "svelte/elements";
	import { cn, type WithElementRef } from "$lib/utils.js";

	// The streak marks what is selected or best; the four semantic colours carry meaning and are never
	// used as decoration (docs/ui-overhaul.md, "Direction").
	export const badgeVariants = tv({
		base: "inline-flex h-5 shrink-0 items-center gap-1 rounded-md border px-1.5 text-xs font-medium whitespace-nowrap [&_svg]:pointer-events-none [&_svg]:size-3",
		variants: {
			variant: {
				default: "bg-muted text-foreground border-transparent",
				outline: "text-muted-foreground",
				streak: "bg-primary/15 text-primary border-primary/40",
				positive: "bg-positive/15 text-positive border-transparent",
				destructive: "bg-destructive/15 text-destructive border-transparent",
				info: "bg-info/15 text-info border-transparent",
				warning: "bg-warning/15 text-warning border-transparent",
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
