<script lang="ts">
	// The Monsters list's calculations: a Calculate menu (monster damage against the character or the party,
	// reachability, and clearing the damage), then their progress and result. The menu sits beside the status it
	// produces; the actions themselves are the options store's.
	import { ErrorState } from '$lib/components/state';
	import { getCharacterStore } from '$lib/character.svelte';
	import { getDamageStore } from '$lib/monsterdamage.svelte';
	import { getMonsterFilterStore } from '$lib/monsters.svelte';
	import { getOptionsStore } from '$lib/options.svelte';
	import { canCalculate, progressText } from '$lib/monsterdamage';
	import { onMount } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';

	const damage = getDamageStore();
	const character = getCharacterStore();
	const boxes = getMonsterFilterStore();
	const opts = getOptionsStore();

	const running = $derived(damage.status.running);
	const label = $derived(
		damage.busy === 'clear'
			? 'Clearing calculated monster damage...'
			: damage.busy
				? running
					? progressText(running)
					: 'Calculating monster damage...'
				: opts.reachBusy
					? 'Calculating reachability...'
					: undefined
	);
	const state = $derived(
		[
			damage.status.char.calculated ? `character${damage.calculatedFor.char ? ` ${damage.calculatedFor.char}` : ''}` : '',
			damage.status.party.calculated ? `party${damage.calculatedFor.party ? ` (${damage.calculatedFor.party})` : ''}` : ''
		]
			.filter(Boolean)
			.join(' and ')
	);

	onMount(() => void damage.refresh());
	$effect(() => {
		void boxes.reachRev;
		void opts.refreshReach();
	});
</script>

<div class="flex flex-wrap items-center gap-2" data-testid="monster-status">
	<DropdownMenu.Root>
		<DropdownMenu.Trigger data-testid="monster-calc-menu">
			{#snippet child({ props })}
				<Button {...props} variant="outline" size="sm">Calculate</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="start" class="min-w-80">
			<DropdownMenu.Item data-testid="monster-calc-reach" disabled={opts.reachBusy} onSelect={() => void opts.calculateReachability()}>
				{opts.reach?.computed ? 'Recalculate reachability' : 'Calculate reachability'}
			</DropdownMenu.Item>
			<DropdownMenu.Item data-testid="monster-calc-char" disabled={!opts.canCalcDamage} onSelect={() => void opts.calcDamage('char')}>
				{opts.charDamageLabel}
			</DropdownMenu.Item>
			<DropdownMenu.Item data-testid="monster-calc-party" disabled={!opts.canCalcPartyDamage} onSelect={() => void opts.calcDamage('party')}>
				{opts.partyDamageLabel}
			</DropdownMenu.Item>
			<DropdownMenu.Item data-testid="monster-calc-clear" disabled={!!damage.busy} onSelect={() => void opts.clearDamage()}>
				Clear calculated damage
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
	{#if label}
		<span class="text-sm tabular-nums" role="status" aria-live="polite" data-testid="damage-progress">{label}</span>
		{#if damage.busy && damage.busy !== 'clear'}
			<Button
				size="sm"
				variant="outline"
				disabled={running?.cancelling}
				onclick={() => void damage.cancel()}
				data-testid="damage-cancel">Cancel</Button
			>
		{/if}
	{:else if damage.note}
		<span class="text-muted-foreground text-sm" data-testid="damage-note">{damage.note}</span>
	{:else if damage.error}
		<ErrorState inline error={damage.error} testid="damage-error" />
	{/if}
	{#if state}
		<span class="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs" data-testid="damage-state">Damage calculated vs {state}</span>
	{:else if !label && !damage.error && !canCalculate(character.doc)}
		<span class="text-muted-foreground text-xs">Pick a class and race to calculate monster damage</span>
	{/if}
	{#if opts.reach?.computed}
		<span class="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs" data-testid="reach-state">Reachability computed</span>
	{/if}
</div>
