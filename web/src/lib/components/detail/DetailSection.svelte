<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		count,
		testid = 'detail-section',
		children
	}: { title: string; count?: number; testid?: string; children: Snippet } = $props();
</script>

<section data-testid={testid} class="mb-4">
	{#if title}
		<h4 class="text-muted-foreground mb-1 text-[11px] font-medium tracking-wide uppercase">
			{title}{#if count !== undefined}<span class="num ml-1.5">{count}</span>{/if}
		</h4>
	{/if}
	{@render children()}
</section>
