<script lang="ts">
	// The line every tool carries saying which character it is using, with a link to its sheet and a "use another"
	// dropdown that borrows a realm character for this tool only. A calculator also gets the switch.
	import { goto } from '$app/navigation';
	import { ErrorState, LoadingState } from '$lib/components/state';
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';
	import CharacterDropdown from './CharacterDropdown.svelte';
	import type { CurrentCharacter } from './current.svelte';

	let {
		current,
		toggle = false,
		ready = true,
		prefix
	}: {
		current: CurrentCharacter;
		/** Show the "Use current character" switch (the calculators). */
		toggle?: boolean;
		/** Without the switch: the character has a class and a race, which is all a planner needs. */
		ready?: boolean;
		/** Test-id prefix (`wsim`, `gear`); the calculators use none. */
		prefix?: string;
	} = $props();
	const src = $derived(current.source);
	// A calculator needs the evaluated character; a planner only a class and race.
	const has = $derived(toggle ? current.character !== undefined : ready);
	const showsWho = $derived(has && (!toggle || current.active));
	// A planner with no character has no note (its own card says so), and with no realm no dropdown either: the
	// row would then be an empty box.
	const noteless = $derived(!toggle && !has && current.override === undefined);
	const blank = $derived(noteless && !current.realmAvailable);
</script>

{#if !blank}
	<div class="bg-muted/40 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border px-3 py-2" data-testid="use-character">
		{#if toggle}
			<label class="flex items-center gap-2 text-sm font-medium">
				<Switch
					bind:checked={() => current.use, (v) => (current.use = v)}
					disabled={current.character === undefined}
					data-testid="use-character-toggle"
				/>
				Use current character
			</label>
		{/if}
		{#if !noteless}
			<span class="text-muted-foreground text-sm" data-testid="use-character-note">
				{#if !has && current.override !== undefined}
					<LoadingState shape="inline" label={src.name} testid="use-character-loading" />
				{:else if !has}
					No character is loaded. Pick one in the top bar, or give the Sandbox a class and race.
				{:else if toggle && !current.active}
					Off: type the numbers in yourself.
				{:else}
					<span class="text-foreground" data-testid={prefix ? `${prefix}-who` : 'use-character-who'}>{src.name}{src.kind ? `, ${src.kind}` : ''}, level {src.level}</span>{src.via === 'override' ? ' (chosen for this tool)' : ''}{#if src.realmId !== undefined && current.attackName}. Attack assumed: {current.attackName} (a realm character has no saved attack).{/if}
				{/if}
			</span>
		{/if}
		{#if showsWho}
			<Button variant="link" class="h-auto p-0" data-testid="use-character-sheet" onclick={() => current.openSheet((p) => void goto(p))}>Open sheet</Button>
		{/if}
		{#if current.realmAvailable}
			<CharacterDropdown
				characters={current.choices}
				selected={current.override === undefined ? [] : [current.override]}
				label="Use another character"
				testid={prefix ? `${prefix}-use-another` : 'use-another'}
				onpick={([id]) => void current.useAnother(id)}
			/>
			{#if current.override !== undefined}
				<Button variant="outline" size="sm" data-testid="use-another-reset" onclick={() => current.clearOverride()}>Back to the active character</Button>
			{/if}
			{#if current.overrideError}<ErrorState inline error={current.overrideError} class="text-xs" />{/if}
		{/if}
	</div>
{/if}
