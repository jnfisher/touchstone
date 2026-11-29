<script lang="ts">
	import type { Tone } from '$lib/detail';
	import { toneClass } from './view';

	let {
		rows,
		onMenu
	}: {
		rows: { label: string; value: string; tone?: Tone; numeric?: boolean }[];
		/** A right-click on a row; the browser's own menu is left to the host's handler. */
		onMenu?: (index: number) => void;
	} = $props();
</script>

<dl class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5">
	{#each rows as r, i (i)}
		{#if r.label}
			<dt class="text-muted-foreground whitespace-nowrap" oncontextmenu={() => onMenu?.(i)}>{r.label}</dt>
			<dd
				class="break-words whitespace-pre-wrap {r.numeric ? 'num text-left' : ''} {toneClass(r.tone)}"
				oncontextmenu={() => onMenu?.(i)}
			>
				{r.value}
			</dd>
		{:else}
			<dd
				class="col-span-2 break-words whitespace-pre-wrap {r.numeric ? 'num text-left' : ''} {toneClass(r.tone)}"
				oncontextmenu={() => onMenu?.(i)}
			>
				{r.value}
			</dd>
		{/if}
	{/each}
</dl>
