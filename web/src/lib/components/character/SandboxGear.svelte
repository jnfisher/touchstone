<script lang="ts">
	// The Sandbox's gear: the slot grid with MME's red warning flags, "equip anywhere" (InvenEquipItem) and
	// the equip messages. Every rule runs on the server; a slot's candidates come from the lists.
	import { Hint } from '$lib/components/ui/hint';
	import { ErrorState } from '$lib/components/state';
	import type { Item } from '$lib/api';
	import { characterClient, equippableChoices, flaggedSlots, type EquipStateDoc } from '$lib/character';
	import type { CharacterStore } from '$lib/character.svelte';
	import { leftOutMessage } from '$lib/compare';
	import { getCompareStore } from '$lib/compare.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Switch } from '$lib/components/ui/switch';
	import ItemPicker from './ItemPicker.svelte';
	import SlotGrid from './SlotGrid.svelte';

	let { store, items }: { store: CharacterStore; items: Item[] } = $props();

	let eqState = $state.raw<EquipStateDoc>();
	let messages = $state<string[]>([]);
	let problem = $state<string>();
	let use2nd = $state(false);
	let toggleOff = $state(true);
	// what "Pin what is worn" could not pin, until the next press
	let pinNote = $state<string>();
	function pinWorn() {
		const byNumber = new Map(items.map((i) => [i.number, i]));
		const left = getCompareStore().pinEquipped($state.snapshot(store.doc.equipped), byNumber);
		pinNote = leftOutMessage(left, (n) => byNumber.get(n)?.name ?? `Item ${n}`);
	}

	const anywhere = $derived(equippableChoices(items));
	const flags = $derived(eqState?.flags ?? []);
	const flagged = $derived(flaggedSlots(flags));
	const names = $derived(new Map(items.map((i) => [i.number, i.name])));
	const slots = $derived(store.doc.equipped.map((item) => ({ item, name: item ? (names.get(item) ?? `Item ${item}`) : '' })));

	// The flags depend on the character, the filter and what is worn.
	const key = $derived(
		JSON.stringify([
			store.doc.class,
			store.doc.race,
			store.doc.level,
			store.doc.alignment,
			store.doc.global_filter,
			store.options.min_item_level,
			store.doc.equipped
		])
	);

	$effect(() => {
		key;
		let alive = true;
		const t = setTimeout(async () => {
			try {
				const out = await characterClient.equipState({ ...$state.snapshot(store.doc), options: $state.snapshot(store.options) });
				if (alive) {
					eqState = out;
					problem = undefined;
				}
			} catch (e) {
				if (alive) problem = e instanceof Error ? e.message : String(e);
			}
		}, 120);
		return () => {
			alive = false;
			clearTimeout(t);
		};
	});

	async function act(item: number, opts: { slot?: number; unequip?: boolean } = {}) {
		try {
			const out = await characterClient.equip({
				character: { ...$state.snapshot(store.doc), options: $state.snapshot(store.options) },
				item,
				use_2nd_wrist: use2nd,
				...opts
			});
			messages = out.messages;
			problem = undefined;
			store.edit((d) => (d.equipped = out.character.equipped));
		} catch (e) {
			problem = e instanceof Error ? e.message : String(e);
		}
	}
</script>

<div data-testid="equip-panel" class="flex flex-col gap-3">
	<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
		<!-- MME's "use character" tick: the calculation reads it and the server's slot rule obeys it -->
		<label class="flex items-center gap-1.5 text-xs">
			<Switch bind:checked={() => store.doc.global_filter, (v) => store.edit((d) => (d.global_filter = v))} data-testid="equip-filter" />
			Only items this character can use
		</label>
		<label class="flex items-center gap-1.5 text-xs">
			<Switch bind:checked={use2nd} data-testid="equip-2nd-wrist" /> New wrist items go to the second wrist
		</label>
		<div class="ml-auto flex flex-wrap gap-2">
			<Hint text="Pin the equipped weapon and armour for Compare">
				{#snippet children(props)}
					<Button
						{...props}
						variant="outline"
						size="sm"
						onclick={pinWorn}
						data-testid="equip-add-compare">Pin what is worn</Button
					>
				{/snippet}
			</Hint>
			<Button variant="outline" size="sm" onclick={() => store.edit((d) => (d.equipped = Array<number>(20).fill(0)))} data-testid="equip-clear"
				>Empty all slots</Button
			>
		</div>
	</div>
	{#if pinNote}<p role="status" class="text-warning text-xs" data-testid="equip-pin-note">{pinNote}</p>{/if}

	<SlotGrid {slots} {flags} doc={store.doc} editable minItemLevel={store.options.min_item_level} onpick={(slot, item) => void act(item, { slot })} />

	<div class="max-w-xl">
		<ItemPicker
			choices={anywhere}
			value={0}
			label="Equip any item (it picks its own slot)"
			noneLabel="Search all armour and weapons..."
			testid="equip-anywhere"
			hover
			onpick={(n) => {
				if (n) void act(n, { unequip: toggleOff });
			}}
		/>
		<label class="mt-1 flex items-center gap-1.5 text-xs">
			<Checkbox bind:checked={toggleOff} data-testid="equip-toggle" /> Choosing a worn item takes it off
		</label>
	</div>
	{#if flagged.length}
		<p class="text-destructive text-xs" data-testid="equip-flags">
			Red: {flagged.join(', ')} (the character cannot use the item, or a two-handed weapon is paired with an off-hand item).
		</p>
	{/if}
	{#each messages as m (m)}<p class="text-muted-foreground text-xs" data-testid="equip-message">{m}</p>{/each}
	{#if problem}<ErrorState inline class="text-xs" error={problem} testid="equip-error" />{/if}
</div>
