<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { DetailHeader as HeaderData } from '$lib/detail';
	import { Badge } from '$lib/components/ui/badge';
	import { badgeVariant } from './view';

	let {
		header,
		mode,
		hideNumber,
		media
	}: {
		header: HeaderData;
		mode: 'panel' | 'page';
		hideNumber: boolean;
		/** The record's art, when there is any. */
		media?: Snippet;
	} = $props();
</script>

<!-- The name wraps rather than being cut: a long record name is read in full in a narrow panel. The name stays in
     view while the rest scrolls. With art beside it the header is some 100 px tall (176 on a
     page), too much to pin, so it scrolls away with the art. -->
<header data-testid="detail-header" class="bg-card flex items-start gap-3 border-b px-3 py-2 {media ? '' : 'sticky top-0 z-10'}">
	{@render media?.()}
	<div class="min-w-0 flex-1">
		<div class="flex min-w-0 items-baseline gap-2">
			<svelte:element
				this={mode === 'page' ? 'h1' : 'h3'}
				data-testid="detail-name"
				class="font-display min-w-0 font-semibold break-words {mode === 'page' ? 'text-2xl' : 'text-sm'}"
			>
				{header.name}
			</svelte:element>
			{#if !hideNumber}
				<span data-testid="detail-number" class="text-muted-foreground num text-xs">#{header.number}</span>
			{/if}
		</div>
		{#if header.badges.length}
			<div data-testid="detail-badges" class="mt-1 flex flex-wrap gap-1">
				{#each header.badges as b (b.id)}
					<Badge variant={badgeVariant(b.tone)}>{b.label}</Badge>
				{/each}
			</div>
		{/if}
	</div>
</header>
