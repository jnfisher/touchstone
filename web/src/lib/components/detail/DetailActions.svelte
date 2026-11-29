<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Hint } from '$lib/components/ui/hint';
	import type { DetailAction } from './view';

	let { actions }: { actions: DetailAction[] } = $props();

	let status = $state('');
	let timer: ReturnType<typeof setTimeout> | undefined;

	function show(text: string) {
		clearTimeout(timer);
		status = text;
		timer = setTimeout(() => (status = ''), 4000);
	}

	async function press(a: DetailAction) {
		if (!a.run) return;
		try {
			const out = await a.run();
			if (typeof out === 'string' && out) show(out);
		} catch (e) {
			show(e instanceof Error ? e.message : String(e));
		}
	}

	onDestroy(() => clearTimeout(timer));
</script>

{#snippet action(a: DetailAction)}
	<Button
		size="sm"
		variant={a.primary ? 'default' : 'outline'}
		href={a.href}
		aria-pressed={a.pressed}
		disabled={!!a.disabled}
		data-testid="action-{a.id}"
		onclick={a.href ? undefined : () => press(a)}
	>
		{a.label}
	</Button>
{/snippet}

{#if actions.length}
	<div data-testid="detail-actions" class="flex flex-wrap items-center gap-1.5">
		{#each actions as a (a.id)}
			{#if a.disabled}
				<!-- A disabled button gets no pointer events or focus, so the reason sits on a wrapper that takes both. -->
				<Hint text={a.disabled}>
					{#snippet children(props)}
						<span {...props} class="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
							{@render action(a)}
						</span>
					{/snippet}
				</Hint>
			{:else}
				{@render action(a)}
			{/if}
		{/each}
		{#if status}
			<span role="status" data-testid="action-status" class="text-muted-foreground text-xs">{status}</span>
		{/if}
	</div>
{/if}
