<script lang="ts">
	import { page } from '$app/state';
	import ExpCalc from '$lib/components/calc/ExpCalc.svelte';
	import GearPlanCalc from '$lib/components/calc/GearPlanCalc.svelte';
	import HitCalc from '$lib/components/calc/HitCalc.svelte';
	import MonsterSimCalc from '$lib/components/calc/MonsterSimCalc.svelte';
	import WeaponSimCalc from '$lib/components/calc/WeaponSimCalc.svelte';

	const name = $derived(page.params.name ?? '');
</script>

<!-- Keyed so a calculator starts from its own defaults when you switch. -->
{#key name}
	{#if name === 'exp'}
		<ExpCalc />
	{:else if name === 'hit'}
		<HitCalc />
	{:else if name === 'monster-sim'}
		<MonsterSimCalc />
	{:else if name === 'weapon-sim'}
		<WeaponSimCalc />
	{:else if name === 'gear-plan'}
		<GearPlanCalc />
	{/if}
{/key}
