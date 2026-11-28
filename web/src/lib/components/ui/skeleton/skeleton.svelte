<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import { cn, type WithElementRef, type WithoutChildren } from "$lib/utils.js";

	export type SkeletonProps = WithElementRef<
		WithoutChildren<HTMLAttributes<HTMLDivElement>>,
		HTMLDivElement
	>;
</script>

<script lang="ts">
	let { ref = $bindable(null), class: className, ...restProps }: SkeletonProps = $props();
</script>

<!-- A placeholder shape says nothing to a screen reader; the region that is loading announces itself. -->
<div
	bind:this={ref}
	data-slot="skeleton"
	aria-hidden="true"
	class={cn("bg-muted animate-pulse rounded-md", className)}
	{...restProps}
></div>
