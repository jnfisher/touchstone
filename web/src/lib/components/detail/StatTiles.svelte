<script lang="ts">
	import { toneClass, type Tile } from './view';

	let { tiles }: { tiles: Tile[] } = $props();
</script>

{#if tiles.length}
	<div data-testid="detail-tiles" class="grid gap-2" style="grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr))">
		{#each tiles as t (t.id)}
			<div data-testid="tile-{t.id}" class="bg-muted rounded-md px-2.5 py-1.5" title={t.hint}>
				<div class="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">{t.label}</div>
				<div class="num text-left text-base font-medium {toneClass(t.tone)}">
					{t.value}{#if t.unit}<span class="text-muted-foreground ml-1 text-xs">{t.unit}</span>{/if}
				</div>
				{#if t.sub}
					<div class="text-muted-foreground text-xs">{t.sub}</div>
				{/if}
			</div>
		{/each}
	</div>
{/if}
