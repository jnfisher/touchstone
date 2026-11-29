<script lang="ts">
	// The twenty equipment slots as tiles, weapon first. A tile opens the items that fit its slot.
	import { EQUIP_SLOTS, type CharacterDoc } from '$lib/character';
	import { SLOT_ORDER } from '$lib/sheet';
	import { Button } from '$lib/components/ui/button';
	import * as Popover from '$lib/components/ui/popover';
	import ItemArt from '$lib/components/ItemArt.svelte';
	import { slotKind } from '$lib/art';
	import SlotCandidates from './SlotCandidates.svelte';

	let {
		slots,
		flags,
		doc,
		editable,
		minItemLevel = 0,
		onpick
	}: {
		slots: { item: number; name: string }[];
		flags?: boolean[];
		doc: CharacterDoc | undefined;
		editable: boolean;
		minItemLevel?: number;
		onpick?: (slot: number, item: number) => void;
	} = $props();

	let openSlot = $state<number>();

	// the outline button sets its dark border in a `dark:` class, which outranks a plain one
	const FLAGGED = 'border-destructive dark:border-destructive';

	function pick(index: number, item: number) {
		openSlot = undefined;
		onpick?.(index, item);
	}
</script>

<!-- Columns follow the sheet's own width, not the window's: beside the Characters list the sheet has half of it. -->
<div data-testid="slot-grid" class="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-2">
	{#each SLOT_ORDER as index (index)}
		{@const item = slots[index]?.item ?? 0}
		{@const flagged = flags?.[index] ?? false}
		<Popover.Root open={openSlot === index} onOpenChange={(o) => (openSlot = o ? index : undefined)}>
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="outline"
						data-testid="slot-{index}"
						data-item={item || undefined}
						data-flagged={flagged}
						class="h-auto w-full justify-start gap-2 px-2 py-1.5 text-left {flagged ? FLAGGED : ''}"
					>
						<span data-slot="slot-art" class="shrink-0"><ItemArt number={item} kind={slotKind(index)} size="sm" /></span>
						<span class="flex min-w-0 flex-col">
							<span class="text-muted-foreground text-[11px]">{EQUIP_SLOTS[index].label}</span>
							{#if item}
								<span class="truncate {flagged ? 'text-destructive' : ''}">{slots[index].name}</span>
							{:else}
								<span class="text-muted-foreground">Empty</span>
							{/if}
						</span>
					</Button>
				{/snippet}
			</Popover.Trigger>
			{#if openSlot === index}
				<Popover.Content class="w-96" align="start">
					<SlotCandidates {index} {doc} worn={item} {editable} {minItemLevel} onpick={(n) => pick(index, n)} />
				</Popover.Content>
			{/if}
		</Popover.Root>
	{/each}
</div>
