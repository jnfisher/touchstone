<script lang="ts">
	import { cn } from '$lib/utils';
	import { BRAND, FEET, POSE_PARTS, STONE_PATH, STREAK_PATH, VIEW_BOX, type Pose } from './basil';

	let {
		pose = 'assaying',
		size = 96,
		title,
		class: className
	}: { pose?: Pose; size?: number | string; title?: string; class?: string } = $props();
</script>

<svg
	data-slot="basil"
	data-pose={pose}
	viewBox={VIEW_BOX}
	width={size}
	height={size}
	class={cn('shrink-0', className)}
	role={title ? 'img' : undefined}
	aria-hidden={title ? undefined : 'true'}
>
	{#if title}<title>{title}</title>{/if}
	{#each FEET as [cx, cy, rx, ry] (cx)}
		<ellipse {cx} {cy} {rx} {ry} fill={BRAND.edge} />
	{/each}
	<path
		d={STONE_PATH}
		fill={BRAND.stone}
		stroke={BRAND.edge}
		stroke-width="3"
		stroke-linejoin="round"
	/>
	<path
		class={pose === 'working' ? 'basil-streak' : undefined}
		d={STREAK_PATH}
		fill="none"
		stroke={BRAND.streak}
		stroke-width="6"
		stroke-linecap="round"
	/>
	{#each POSE_PARTS[pose] as part, i (i)}
		{#if part.tag === 'circle'}
			<circle
				cx={part.cx}
				cy={part.cy}
				r={part.r}
				fill={part.fill ? BRAND[part.fill] : 'none'}
				stroke={part.stroke ? BRAND[part.stroke] : undefined}
				stroke-width={part.width}
			/>
		{:else}
			<path
				d={part.d}
				fill="none"
				stroke={BRAND[part.stroke]}
				stroke-width={part.width}
				stroke-linecap="round"
			/>
		{/if}
	{/each}
</svg>

<style>
	/* The streak glints while a calculation runs; it is the only moving part. */
	.basil-streak {
		animation: basil-streak 1.2s ease-in-out infinite alternate;
	}

	@keyframes basil-streak {
		from {
			opacity: 1;
		}
		to {
			opacity: 0.45;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.basil-streak {
			animation: none;
		}
	}
</style>
