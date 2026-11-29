<script lang="ts">
	import { Hint } from '$lib/components/ui/hint';
	import { toneClass, type Tile } from './view';

	let { tiles }: { tiles: Tile[] } = $props();
</script>

{#if tiles.length}
	<div data-testid="detail-tiles" class="grid grid-cols-2 gap-2 md:grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))]">
		{#each tiles as t (t.id)}
			{#if t.hint}
				<Hint text={t.hint}>
					{#snippet children(props)}
						<div
							{...props}
							data-testid="tile-{t.id}"
							class="bg-muted rounded-md px-2.5 py-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
						>
							{@render body(t)}
						</div>
					{/snippet}
				</Hint>
			{:else}
				<div data-testid="tile-{t.id}" class="bg-muted rounded-md px-2.5 py-1.5">{@render body(t)}</div>
			{/if}
		{/each}
	</div>
{/if}

{#snippet body(t: Tile)}
	<div class="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">{t.label}</div>
	<div class="num text-left text-base font-medium {toneClass(t.tone)}">
		{t.value}{#if t.unit}<span class="text-muted-foreground ml-1 text-xs">{t.unit}</span>{/if}
	</div>
	{#if t.sub}
		<div class="text-muted-foreground text-xs">{t.sub}</div>
	{/if}
{/snippet}
