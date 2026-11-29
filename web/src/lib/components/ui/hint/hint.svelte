<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { hasTooltipProvider } from '$lib/components/ui/tooltip/tooltip-provider.svelte';

	let {
		text,
		side = 'top',
		children
	}: {
		text: string;
		side?: 'top' | 'right' | 'bottom' | 'left';
		/** The trigger: spread `props` onto the control so the tooltip opens on its hover and focus. */
		children: Snippet<[Record<string, unknown>]>;
	} = $props();

	// The layout's Provider sets the delay for every hint and keeps one open at a time; a component rendered
	// outside the layout (a server-rendered test) still needs one to exist.
	const provided = hasTooltipProvider();
</script>

{#snippet hint()}
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				{@render children(props)}
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content {side}>{text}</Tooltip.Content>
	</Tooltip.Root>
{/snippet}

{#if !text}
	<!-- nothing to say: the control stands alone, without an empty bubble -->
	{@render children({})}
{:else if provided}
	{@render hint()}
{:else}
	<Tooltip.Provider>{@render hint()}</Tooltip.Provider>
{/if}
