<script lang="ts">
	// One frame for every tool: the same header, the same line saying which character it uses, and for the
	// calculators inputs beside results (stacked on a narrow screen).
	import type { Snippet } from 'svelte';
	import { toolFor, type ToolSlug } from '$lib/tools';
	import type { CurrentCharacter } from './current.svelte';
	import { cardCls } from './styles';
	import ToolCharacter from './ToolCharacter.svelte';

	let {
		slug,
		testid,
		current,
		toggle = false,
		ready = true,
		prefix,
		layout = 'split',
		class: className = '',
		inputs,
		results,
		children
	}: {
		slug: ToolSlug;
		testid: string;
		current?: CurrentCharacter;
		toggle?: boolean;
		ready?: boolean;
		prefix?: string;
		layout?: 'split' | 'stack';
		class?: string;
		inputs?: Snippet;
		results?: Snippet;
		children?: Snippet;
	} = $props();
	const tool = $derived(toolFor(slug));
</script>

<div data-testid={testid} class="flex h-full min-h-0 flex-col gap-2 {layout === 'split' ? 'overflow-auto' : className}">
	<header class="flex flex-col gap-1" data-testid="tool-header">
		<div class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
			<a href="/tools" class="text-info text-sm hover:underline" data-testid="tool-back">Tools</a>
			<h1 class="text-base font-semibold" data-testid="tool-title">{tool.label}</h1>
			<p class="text-muted-foreground text-sm">{tool.blurb}</p>
		</div>
		{#if current}
			<ToolCharacter {current} {toggle} {ready} {prefix} />
		{/if}
	</header>
	{#if layout === 'split'}
		<div class="grid items-start gap-4 lg:grid-cols-[23rem_minmax(0,1fr)]">
			<section class={cardCls} aria-label="Inputs" data-testid="tool-inputs">{@render inputs?.()}</section>
			<section class={cardCls} aria-label="Results" data-testid="tool-results">{@render results?.()}</section>
		</div>
	{:else}
		{@render children?.()}
	{/if}
</div>
