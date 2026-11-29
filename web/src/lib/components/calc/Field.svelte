<script lang="ts">
	// A labelled text box. MME reads these with Val(), so they stay text: "abc" is a valid entry.
	import { Hint } from '$lib/components/ui/hint';
	import { Input } from '$lib/components/ui/input';
	import { labelCls } from './styles';

	let {
		label,
		value = $bindable(),
		testid,
		note = '',
		disabled = false,
		hint = '',
		oninput
	}: {
		label: string;
		value: string;
		testid: string;
		/** What the weapon adds or removes, shown beside the box (MME's *Adj labels). */
		note?: string;
		disabled?: boolean;
		hint?: string;
		/** Runs after the box changes (typing, not a rewrite from outside). */
		oninput?: () => void;
	} = $props();
</script>

<label class="flex flex-col gap-1">
	<span class="{labelCls} flex h-4 items-center justify-between">
		<span>{label}</span>
		{#if note}<span class="text-foreground num" data-testid="{testid}-note">{note}</span>{/if}
	</span>
	{#if hint}
		<Hint text={hint}>
			{#snippet children(props)}{@render box(props)}{/snippet}
		</Hint>
	{:else}
		{@render box({})}
	{/if}
</label>

{#snippet box(props: Record<string, unknown>)}
	<Input {...props} type="text" numeric inputmode="decimal" autocomplete="off" bind:value {oninput} {disabled} data-testid={testid} />
{/snippet}
