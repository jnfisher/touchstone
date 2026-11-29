<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Basil, type Pose } from '$lib/components/brand';
	import { cn } from '$lib/utils';

	let {
		title,
		text,
		pose = 'dozing',
		size = 'md',
		testid = 'empty',
		class: className,
		children
	}: {
		title: string;
		text?: string;
		pose?: Pose | 'none';
		size?: 'sm' | 'md';
		testid?: string;
		class?: string;
		children?: Snippet;
	} = $props();
</script>

<div
	data-slot="empty-state"
	data-testid={testid}
	class={cn('flex flex-col items-center gap-2 text-center', size === 'md' ? 'py-10' : 'py-4', className)}
>
	{#if pose !== 'none'}<Basil {pose} size={size === 'md' ? 96 : 56} />{/if}
	<p class="text-sm font-medium">{title}</p>
	{#if text}<p class="text-muted-foreground max-w-sm text-sm">{text}</p>{/if}
	{#if children}<div class="flex gap-2">{@render children()}</div>{/if}
</div>
