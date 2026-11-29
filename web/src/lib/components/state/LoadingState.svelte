<script lang="ts">
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { Basil } from '$lib/components/brand';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { cn } from '$lib/utils';

	let {
		label,
		verb = 'Loading',
		shape = 'rows',
		rows = 8,
		working = false,
		testid = 'loading',
		class: className
	}: {
		label: string;
		verb?: string;
		shape?: 'rows' | 'panel' | 'inline';
		rows?: number;
		working?: boolean;
		testid?: string;
		class?: string;
	} = $props();

	const text = $derived(`${verb} ${label}`);
	// The inline form sits inside a sentence, a button or a label, where only a phrasing element is valid.
	const tag = $derived(shape === 'inline' && !working ? 'span' : 'div');
</script>

<svelte:element
	this={tag}
	role="status"
	aria-live="polite"
	aria-busy="true"
	data-slot="loading-state"
	data-testid={testid}
	class={cn(
		// the visible text takes its size and colour from the root, so a site's `class` can change them
		'text-muted-foreground text-sm',
		working ? 'flex flex-col items-center gap-2 py-6' : shape === 'inline' ? 'inline-flex items-center gap-1.5' : 'flex flex-col',
		!working && shape === 'rows' && 'gap-1',
		!working && shape === 'panel' && 'gap-3',
		className
	)}
>
	{#if working}
		<Basil pose="working" size={72} />
		<span>{text}</span>
	{:else if shape === 'inline'}
		<LoaderCircle class="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
		<span>{text}</span>
	{:else if shape === 'panel'}
		<span class="sr-only">{text}</span>
		<Skeleton class="h-6 w-1/2" />
		<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
			{#each [0, 1, 2, 3] as n (n)}<Skeleton class="h-14" />{/each}
		</div>
		{#each [0, 1, 2] as n (n)}<Skeleton class="h-4 w-full" />{/each}
	{:else}
		<span class="sr-only">{text}</span>
		{#each Array.from({ length: rows }, (_, i) => i) as n (n)}<Skeleton class="h-6 w-full" />{/each}
	{/if}
</svelte:element>
