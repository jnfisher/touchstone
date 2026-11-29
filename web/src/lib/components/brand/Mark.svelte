<script lang="ts">
	import { cn } from '$lib/utils';
	import { BRAND, STONE_PATH, STREAK_PATH, VIEW_BOX } from './basil';

	let {
		size = 24,
		title,
		class: className
	}: { size?: number | string; title?: string; class?: string } = $props();
</script>

<svg
	data-slot="mark"
	viewBox={VIEW_BOX}
	width={size}
	height={size}
	class={cn('shrink-0', className)}
	role={title ? 'img' : undefined}
	aria-hidden={title ? undefined : 'true'}
>
	{#if title}<title>{title}</title>{/if}
	<path
		d={STONE_PATH}
		fill={BRAND.stone}
		stroke={BRAND.edge}
		stroke-width="3"
		stroke-linejoin="round"
	/>
	<path d={STREAK_PATH} fill="none" stroke={BRAND.streak} stroke-width="6" stroke-linecap="round" />
</svg>
