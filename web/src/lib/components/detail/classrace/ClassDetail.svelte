<script lang="ts">
	import type { Pane } from '$lib/detail';
	import ChipList from '../ChipList.svelte';
	import DetailSection from '../DetailSection.svelte';
	import FactTable from '../FactTable.svelte';
	import GenericBody from '../GenericBody.svelte';
	import type { DetailContext } from '../view';
	import BuildSection from './BuildSection.svelte';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();
</script>

<div data-testid="class-detail">
	{#if !pane.class}
		<GenericBody {pane} {ctx} />
	{:else}
		<DetailSection title="Equipment">
			<FactTable
				rows={[
					{ label: 'Weapons', value: pane.class.weapon.label },
					{ label: 'Armour', value: pane.class.armour.label }
				]}
			/>
		</DetailSection>
		{#if pane.class.abilities.length > 0}
			<DetailSection title="Abilities" testid="class-abilities">
				<ChipList items={pane.class.abilities.map((a) => ({ label: a.text }))} />
			</DetailSection>
		{/if}
		<BuildSection kind="class" number={ctx.number} />
	{/if}
</div>
