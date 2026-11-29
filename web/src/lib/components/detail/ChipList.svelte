<script lang="ts">
	import type { RefTarget, Tone } from '$lib/detail';
	import { Badge } from '$lib/components/ui/badge';
	import { Hint } from '$lib/components/ui/hint';
	import { targetHref } from './links';
	import { badgeVariant } from './view';

	let {
		items
	}: { items: { label: string; target?: RefTarget | null; href?: string; tone?: Tone; title?: string }[] } = $props();

	function chip(c: (typeof items)[number]) {
		return {
			variant: badgeVariant(c.tone),
			href: c.href ?? targetHref(c.target ?? null),
			'data-item': c.target?.table === 'items' ? c.target.number : undefined
		};
	}
</script>

<div class="flex flex-wrap gap-1">
	{#each items as c, i (i)}
		{#if c.title}
			<Hint text={c.title}>
				{#snippet children(props)}
					<Badge {...props} {...chip(c)}>{c.label}</Badge>
				{/snippet}
			</Hint>
		{:else}
			<Badge {...chip(c)}>{c.label}</Badge>
		{/if}
	{/each}
</div>
