<script lang="ts">
	// The head of a character sheet, the same for the Sandbox and a realm character: who it is, which kind,
	// and the actions. "Make active" is the one primary action, so it alone carries the streak.
	import type { Snippet } from 'svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';

	let {
		name,
		line,
		kind,
		active,
		onActive,
		actions
	}: { name: string; line: string; kind: 'sandbox' | 'realm'; active: boolean; onActive: () => void; actions?: Snippet } = $props();
</script>

<div class="flex flex-wrap items-start gap-x-4 gap-y-2">
	<div class="min-w-0">
		<div class="flex flex-wrap items-center gap-2">
			<h2 data-testid="sheet-name" class="font-display text-lg font-semibold">{name}</h2>
			<Badge variant="outline" data-testid="sheet-kind">{kind === 'sandbox' ? 'Sandbox' : 'Realm, read-only'}</Badge>
		</div>
		<p data-testid="sheet-line" class="text-muted-foreground text-sm">{line}</p>
	</div>
	<div data-testid="sheet-actions" class="ml-auto flex flex-wrap items-center gap-2">
		{#if active}
			<Button size="sm" variant="secondary" disabled data-testid="make-active">Active character</Button>
		{:else}
			<Button size="sm" variant="default" data-testid="make-active" onclick={onActive}>Make active</Button>
		{/if}
		{@render actions?.()}
	</div>
</div>
