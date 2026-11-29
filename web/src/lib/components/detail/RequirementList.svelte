<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import XIcon from '@lucide/svelte/icons/x';
	import MinusIcon from '@lucide/svelte/icons/minus';
	import type { Requirement } from '$lib/detail';
	import { metState } from './view';

	let { requirements }: { requirements: Requirement[] } = $props();
</script>

<ul data-testid="requirements" class="flex flex-col gap-0.5">
	<!-- Keyed by position: an item with two alignment abilities has two rows of id `alignment`. -->
	{#each requirements as r, i (i)}
		{@const state = metState(r)}
		<li data-met={state} class="flex items-center gap-1.5">
			{#if state === 'met'}
				<CheckIcon class="text-positive size-3.5 shrink-0" aria-label="met" />
			{:else if state === 'unmet'}
				<XIcon class="text-destructive size-3.5 shrink-0" aria-label="not met" />
			{:else}
				<MinusIcon class="text-muted-foreground size-3.5 shrink-0" aria-label="not checked" />
			{/if}
			<span class="text-muted-foreground">{r.label}</span>
			<span>{r.need}</span>
			{#if r.have !== null}
				<span class="text-muted-foreground text-xs">you: {r.have}</span>
			{/if}
		</li>
	{/each}
</ul>
