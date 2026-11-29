<script lang="ts">
	import { cardCls, headingCls } from '$lib/components/calc/styles';
	import { TOOLS, TOOL_GROUPS, toolHref } from '$lib/tools';
</script>

<div class="flex h-full flex-col gap-4 overflow-auto" data-testid="tools-hub">
	<h1 class="text-lg font-semibold">Tools</h1>
	{#each TOOL_GROUPS as g (g.id)}
		<section aria-labelledby="tools-group-{g.id}">
			<h2 id="tools-group-{g.id}" class={headingCls}>{g.label}</h2>
			<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
				{#each TOOLS.filter((t) => t.group === g.id) as t (t.slug)}
					<a href={toolHref(t.slug)} class="{cardCls} hover:bg-accent flex flex-col gap-1" data-testid="tool-card-{t.slug}">
						<span class="text-sm font-medium">{t.label}</span>
						<span class="text-muted-foreground text-sm">{t.blurb}</span>
					</a>
				{/each}
			</div>
		</section>
	{/each}
</div>
