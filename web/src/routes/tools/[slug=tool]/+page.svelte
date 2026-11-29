<script lang="ts">
	import { page } from '$app/state';
	import ExpCalc from '$lib/components/calc/ExpCalc.svelte';
	import GearPlanCalc from '$lib/components/calc/GearPlanCalc.svelte';
	import HitCalc from '$lib/components/calc/HitCalc.svelte';
	import MonsterSimCalc from '$lib/components/calc/MonsterSimCalc.svelte';
	import WeaponSimCalc from '$lib/components/calc/WeaponSimCalc.svelte';

	const slug = $derived(page.params.slug ?? '');
</script>

<!-- Keyed so a tool starts from its own defaults when you switch. -->
{#key slug}
	{#if slug === 'exp'}
		<ExpCalc />
	{:else if slug === 'hit'}
		<HitCalc />
	{:else if slug === 'monster-sim'}
		<MonsterSimCalc />
	{:else if slug === 'weapon-sim'}
		<WeaponSimCalc />
	{:else if slug === 'gear-plan'}
		<GearPlanCalc />
	{/if}
{/key}
