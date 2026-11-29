<script lang="ts">
	import type { PaneLine } from '$lib/detail';
	import { isReachCompute, routeLine } from '$lib/detail';
	import { Button } from '$lib/components/ui/button';
	import { HintTerm } from '$lib/components/ui/hint';
	import { cellWording, lineWording } from '$lib/wording';
	import DetailSection from './DetailSection.svelte';
	import RecordLink from './RecordLink.svelte';
	import { INLINE_LINK_CLASS, LINE_SECTION_TITLE, groupLines, toneClass, type DetailContext } from './view';

	let { lines, ctx }: { lines: PaneLine[]; ctx: DetailContext } = $props();

	const groups = $derived(groupLines(lines));
</script>

<!-- The monster pane: MME's lvMonsterDetail line by line, with its tones and bold kept. The calculated
     sections' labels are shown in words; "Copy details" still copies the server's text. -->
<div data-testid="pane-lines">
	{#each groups as g, gi (gi)}
		<DetailSection testid="lines-{g.section}" title={LINE_SECTION_TITLE[g.section]}>
			<dl class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5">
				{#each g.rows as { line: l, index } (index)}
					{@const route = routeLine(l.kind)}
					{@const words = lineWording(l.section, l.label)}
					<dt
						class="whitespace-nowrap {l.bold ? 'font-semibold' : ''} {toneClass(l.tone) || 'text-muted-foreground'}"
						oncontextmenu={() => ctx.onMenu?.({ part: 'line', index })}
					>
						<HintTerm text={words.hint ?? ''}>{words.label}</HintTerm>
					</dt>
					<dd class="min-w-0 break-words whitespace-pre-wrap" oncontextmenu={() => ctx.onMenu?.({ part: 'line', index })}>
						{#each l.cells as c, j (j)}
							{@const cls = `${c.bold ? 'font-semibold' : ''} ${toneClass(c.tone)}`}
							{@const text = cellWording(l.section, c.text)}
							<div class={cls}>
								{#if j === 0 && ctx.onReachCompute && isReachCompute(l.kind)}
									{@const compute = ctx.onReachCompute}
									<!-- The line's muted tone would make the button read as plain text, so it keeps the link's own colour. -->
									<Button
										variant="link"
										class="{INLINE_LINK_CLASS} {c.bold ? 'font-semibold' : ''}"
										data-testid="pane-reach-compute"
										onclick={() => compute()}
									>
										{text}
									</Button>
								{:else if j === 0 && ctx.onRoute && route}
									{@const open = ctx.onRoute}
									<Button variant="link" class="{INLINE_LINK_CLASS} {cls}" data-testid="pane-route" onclick={() => open(route.alt)}>
										{text}
									</Button>
								{:else if j === 0 && l.target}
									{@const follow = ctx.onLink}
									<RecordLink target={l.target} onLink={follow ? (t) => follow(t) : undefined}>{text}</RecordLink>
								{:else}
									{text}
								{/if}
							</div>
						{/each}
					</dd>
				{/each}
			</dl>
		</DetailSection>
	{/each}
</div>
