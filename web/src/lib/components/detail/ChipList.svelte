<script lang="ts">
	import type { RefTarget, Tone } from '$lib/detail';
	import { Badge } from '$lib/components/ui/badge';
	import { targetHref } from './links';
	import { badgeVariant } from './view';

	let {
		items
	}: { items: { label: string; target?: RefTarget | null; href?: string; tone?: Tone; title?: string }[] } = $props();
</script>

<div class="flex flex-wrap gap-1">
	{#each items as c, i (i)}
		<Badge
			variant={badgeVariant(c.tone)}
			href={c.href ?? targetHref(c.target ?? null)}
			title={c.title}
			data-item={c.target?.table === 'items' ? c.target.number : undefined}
		>
			{c.label}
		</Badge>
	{/each}
</div>
