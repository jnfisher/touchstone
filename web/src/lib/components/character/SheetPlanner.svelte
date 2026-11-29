<script lang="ts">
	// The Gear Planner as a section of a character sheet: it plans for the sheet's own character, and "Wear" writes
	// the Sandbox's slots (a realm character is never written; its set is tried on a Sandbox copy instead).
	import { ErrorState } from '$lib/components/state';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { copyToSandbox, getSandboxStore, type ActiveChoice } from '$lib/character.svelte';
	import type { CharacterDoc } from '$lib/character';
	import { characterPath } from '$lib/characters';
	import GearPlanCalc from '../calc/GearPlanCalc.svelte';

	let { who, input }: { who: ActiveChoice; input?: CharacterDoc } = $props();

	let error = $state<string>();

	async function tryInSandbox(eq: number[]) {
		if (!input) return;
		error = undefined;
		try {
			await copyToSandbox(getSandboxStore(), { ...input, equipped: eq });
			// the list's filters are in the address and stay, as on every other way from one sheet to another
			await goto(characterPath({ kind: 'sandbox' }) + page.url.search);
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}
</script>

<!-- keyed so a different character starts a fresh planner (it reads which character once) -->
{#key who.kind === 'realm' ? who.id : 'sandbox'}
	{#if who.kind === 'sandbox'}
		<GearPlanCalc embedded {who} onwear={(eq) => getSandboxStore().edit((d) => (d.equipped = eq))} />
	{:else}
		<GearPlanCalc embedded {who} wearLabel="Try this set in the Sandbox" onwear={input ? (eq) => void tryInSandbox(eq) : undefined} />
	{/if}
{/key}
{#if error}<ErrorState inline class="mt-2" {error} testid="sheet-planner-error" />{/if}
