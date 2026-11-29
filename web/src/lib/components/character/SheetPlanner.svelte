<script lang="ts">
	// The Gear Planner as a section of a character sheet: it plans for the sheet's own character, and "Wear" writes
	// the Sandbox's slots (a realm character is never written; its set is tried on a Sandbox copy instead).
	import { ErrorState } from '$lib/components/state';
	import { getSandboxStore, type ActiveChoice } from '$lib/character.svelte';
	import type { CharacterDoc } from '$lib/character';
	import GearPlanCalc from '../calc/GearPlanCalc.svelte';

	let {
		who,
		input,
		ontry
	}: {
		who: ActiveChoice;
		input?: CharacterDoc;
		/** A realm sheet's copy to the Sandbox wearing `doc`'s set; the page queues it with its other picks. Resolves to the error, if any. */
		ontry?: (doc: CharacterDoc) => Promise<string | undefined>;
	} = $props();

	let error = $state<string>();

	async function tryInSandbox(eq: number[]) {
		if (!input || !ontry) return;
		error = undefined;
		error = await ontry({ ...input, equipped: eq });
	}
</script>

<!-- keyed so a different character starts a fresh planner (it reads which character once) -->
{#key who.kind === 'realm' ? who.id : 'sandbox'}
	{#if who.kind === 'sandbox'}
		<GearPlanCalc embedded {who} onwear={(eq) => getSandboxStore().edit((d) => (d.equipped = eq))} />
	{:else}
		<!-- one swap is tried the same way as the whole set, on a Sandbox copy, and both buttons say so -->
		<GearPlanCalc
			embedded
			{who}
			wearLabel="Try this set in the Sandbox"
			wearOneLabel="Try in the Sandbox"
			onwear={input && ontry ? (eq) => void tryInSandbox(eq) : undefined}
		/>
	{/if}
{/key}
{#if error}<ErrorState inline class="mt-2" {error} testid="sheet-planner-error" />{/if}
