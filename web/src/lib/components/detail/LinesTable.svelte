<script lang="ts">
	import type { PaneLine } from '$lib/detail';
	import { isReachCompute, routeLine } from '$lib/detail';
	import { Button } from '$lib/components/ui/button';
	import DetailSection from './DetailSection.svelte';
	import RecordLink from './RecordLink.svelte';
	import { LINE_SECTION_TITLE, groupLines, toneClass, type DetailContext } from './view';

	let { lines, ctx }: { lines: PaneLine[]; ctx: DetailContext } = $props();

	const groups = $derived(groupLines(lines));
	const LINK_BUTTON = 'h-auto p-0 text-left font-[inherit] whitespace-normal';
</script>

<!-- The monster pane: MME's lvMonsterDetail line by line, with its tones and bold kept. -->
<div data-testid="pane-lines">
	{#each groups as g, gi (gi)}
		<DetailSection testid="lines-{g.section}" title={LINE_SECTION_TITLE[g.section]}>
			<dl class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5">
				{#each g.rows as { line: l, index } (index)}
					{@const route = routeLine(l.kind)}
					<dt
						class="text-muted-foreground whitespace-nowrap {l.bold ? 'font-semibold' : ''} {toneClass(l.tone)}"
						oncontextmenu={() => ctx.onMenu?.({ part: 'line', index })}
					>
						{l.label}
					</dt>
					<dd class="min-w-0 break-words whitespace-pre-wrap" oncontextmenu={() => ctx.onMenu?.({ part: 'line', index })}>
						{#each l.cells as c, j (j)}
							{@const cls = `${c.bold ? 'font-semibold' : ''} ${toneClass(c.tone)}`}
							<div class={cls}>
								{#if j === 0 && ctx.onReachCompute && isReachCompute(l.kind)}
									{@const compute = ctx.onReachCompute}
									<Button variant="link" class="{LINK_BUTTON} {cls}" data-testid="pane-reach-compute" onclick={() => compute()}>
										{c.text}
									</Button>
								{:else if j === 0 && ctx.onRoute && route}
									{@const open = ctx.onRoute}
									<Button variant="link" class="{LINK_BUTTON} {cls}" data-testid="pane-route" onclick={() => open(route.alt)}>
										{c.text}
									</Button>
								{:else if j === 0 && l.target}
									{@const follow = ctx.onLink}
									<RecordLink target={l.target} onLink={follow ? (t) => follow(t) : undefined}>{c.text}</RecordLink>
								{:else}
									{c.text}
								{/if}
							</div>
						{/each}
					</dd>
				{/each}
			</dl>
		</DetailSection>
	{/each}
</div>
