<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '$lib/utils.js';
	import Hint from './hint.svelte';

	let {
		text,
		side = 'top',
		class: className,
		children
	}: {
		text: string;
		side?: 'top' | 'right' | 'bottom' | 'left';
		class?: string;
		children: Snippet;
	} = $props();
</script>

<!-- Words with an explanation behind them, such as a column heading: the dotted underline says there is one,
     and the span takes focus so a keyboard reaches it as a pointer does. -->
{#if text}
	<Hint {text} {side}>
		{#snippet children(props)}
			<span
				{...props}
				class={cn(
					'decoration-muted-foreground cursor-help rounded-sm underline decoration-dotted underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
					className
				)}>{@render content()}</span
			>
		{/snippet}
	</Hint>
{:else}
	<span class={className}>{@render content()}</span>
{/if}

{#snippet content()}{@render children()}{/snippet}
