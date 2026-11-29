<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { RefTarget } from '$lib/detail';
	import { Button } from '$lib/components/ui/button';
	import { targetHref } from './links';
	import { INLINE_LINK_CLASS } from './view';

	let {
		target,
		onLink,
		children
	}: {
		target: RefTarget | null;
		/** For a target with no address (a room list): the host decides what opening it means. */
		onLink?: (t: RefTarget) => void;
		children: Snippet;
	} = $props();

	const href = $derived(targetHref(target));
	// The item popover finds its record by this attribute.
	const item = $derived(target?.table === 'items' ? target.number : undefined);
</script>

{#if target && href}
	<a {href} class="text-info hover:underline" data-testid="pane-link" data-item={item}>{@render children()}</a>
{:else if target && onLink}
	<Button
		variant="link"
		class={INLINE_LINK_CLASS}
		data-testid="pane-link"
		data-item={item}
		onclick={() => onLink(target)}
	>
		{@render children()}
	</Button>
{:else}
	<span>{@render children()}</span>
{/if}
