<script lang="ts">
	// One section of the character sheet: a small heading, an optional count and actions, then the body.
	import type { Snippet } from 'svelte';
	import { Button } from '$lib/components/ui/button';

	let {
		title,
		testid,
		count,
		collapsible = false,
		open = $bindable(true),
		actions,
		children
	}: {
		title: string;
		testid: string;
		count?: number;
		collapsible?: boolean;
		open?: boolean;
		actions?: Snippet;
		children: Snippet;
	} = $props();
</script>

<section data-testid={testid} class="bg-card text-card-foreground rounded-lg border p-3">
	<div class="mb-2 flex items-center gap-2">
		<h3 class="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
			{#if collapsible}
				<Button
					variant="ghost"
					size="sm"
					class="-ml-2 text-[11px] font-medium tracking-wide uppercase"
					aria-expanded={open}
					data-testid="{testid}-toggle"
					onclick={() => (open = !open)}>{title}</Button
				>
			{:else}
				{title}
			{/if}
		</h3>
		{#if count !== undefined}<span class="num text-muted-foreground text-xs">{count}</span>{/if}
		{#if actions}<div class="ml-auto flex items-center gap-2">{@render actions()}</div>{/if}
	</div>
	{#if !collapsible || open}
		{@render children()}
	{/if}
</section>
