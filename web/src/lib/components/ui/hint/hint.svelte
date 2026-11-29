<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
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

	// The trigger's handlers (open on hover and focus, close on a press or a click) reach the element as
	// listeners of an attachment, not as `on...` props: a site that spreads the props and then sets its own
	// `onclick` would otherwise replace the trigger's, and the bubble stayed open after Enter. An attachment
	// is keyed by a symbol no attribute can overwrite, and one stable function keeps its listeners for the
	// element's life while reading the trigger's current handlers.
	const ATTACH = createAttachmentKey();
	let handlers: Record<string, (e: Event) => void> = {};
	function listen(node: Element) {
		const names = Object.keys(handlers).map((k) => k.slice(2));
		const relay = (e: Event) => handlers[`on${e.type}`]?.(e);
		for (const n of names) node.addEventListener(n, relay);
		return () => {
			for (const n of names) node.removeEventListener(n, relay);
		};
	}

	function robust(props: Record<string | symbol, unknown>): Record<string | symbol, unknown> {
		const out: Record<string | symbol, unknown> = {};
		const own: Record<string, (e: Event) => void> = {};
		for (const key of Reflect.ownKeys(props)) {
			const value = props[key];
			if (typeof key === 'string' && /^on[a-z]+$/.test(key) && typeof value === 'function') own[key] = value as (e: Event) => void;
			else out[key] = value;
		}
		handlers = own;
		out[ATTACH] = listen;
		return out;
	}
</script>

{#snippet hint()}
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				{@render children(robust(props))}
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
