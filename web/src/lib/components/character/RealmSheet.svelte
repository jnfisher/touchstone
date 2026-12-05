<script lang="ts">
	// A realm character's sheet, laid out like the Sandbox's: header, tiles, the gear on the slot grid, then
	// touchstone's calculation beside the game's stored values (a difference is highlighted, with the cause on
	// hover), pack, spells, abilities and the derived numbers. Items, spells and the location link to their records.
	import { Hint, HintTerm } from '$lib/components/ui/hint';
	import { EmptyState, ErrorState } from '$lib/components/state';
	import { goto } from '$app/navigation';
	import { pathForTarget } from '$lib/follow';
	import { recordPath, roomPath } from '$lib/recordurl';
	import type { CharacterDoc } from '$lib/character';
	import { StatTiles } from '$lib/components/detail';
	import { Button } from '$lib/components/ui/button';
	import { coinText, fullName, lastOnText, sheetGroups, storedOnly, unexplained, type RealmDetail } from '$lib/realm';
	import { sheetTiles, wornSlots } from '$lib/sheet';
	import DerivedPanel from './DerivedPanel.svelte';
	import RealmQuestsPanel from './RealmQuestsPanel.svelte';
	import { abilityQuestRows, questRows } from '$lib/quests';
	import SheetHeader from './SheetHeader.svelte';
	import SheetPlanner from './SheetPlanner.svelte';
	import SheetSection from './SheetSection.svelte';
	import SheetSpells from './SheetSpells.svelte';
	import SlotGrid from './SlotGrid.svelte';

	let {
		detail,
		input,
		isActive,
		onActive,
		onCopy,
		onTry
	}: {
		detail: RealmDetail;
		input: CharacterDoc | undefined;
		isActive: boolean;
		onActive: () => void;
		onCopy: () => void;
		onTry: (doc: CharacterDoc) => Promise<string | undefined>;
	} = $props();

	let plannerOpen = $state(false);
	const id = $derived(detail.identity);
	const groups = $derived(sheetGroups(detail.comparison));
	const stored = $derived(storedOnly(detail.game));
	const odd = $derived(unexplained(detail.comparison));
	const questsDone = $derived(
		questRows(detail.abilities).filter((r) => r.state === 'done').length +
			abilityQuestRows(detail.abilities, detail.identity.class, detail.identity.level).filter((r) => r.state === 'learned').length
	);

	async function openItem(n: number) {
		const to = await pathForTarget({ table: 'items', number: n });
		if (to) void goto(to);
	}
	function openSpell(n: number) {
		void goto(recordPath('spells', n));
	}
	function openRoom() {
		void goto(roomPath(id.map, id.room));
	}

	// a record link inside running text: the link button without its control height and padding, and free to
	// narrow so a long name wraps instead of pushing its row wider
	const link = 'h-auto min-w-0 shrink justify-start p-0 text-left font-normal whitespace-normal';
	const sub = 'text-muted-foreground mt-3 mb-1 text-[11px] font-medium tracking-wide uppercase';
</script>

<div class="h-full space-y-3 overflow-auto pr-1" data-testid="realm-sheet">
	<SheetHeader
		name={fullName(id)}
		line="{id.title ? `${id.title}, ` : ''}{id.race_name} {id.class_name}, level {id.level}"
		kind="realm"
		active={isActive}
		{onActive}
	>
		{#snippet actions()}
			<Button variant="outline" size="sm" data-testid="copy-to-sandbox" onclick={onCopy}>Copy to sandbox</Button>
		{/snippet}
	</SheetHeader>

	{#if detail.sheet}<StatTiles tiles={sheetTiles(detail.sheet)} />{/if}

	<SheetSection title="Gear" testid="sheet-worn">
		<SlotGrid slots={wornSlots(detail)} doc={input} editable={false} />
	</SheetSection>

	<SheetSection title="Gear Planner" testid="sheet-planner" collapsible bind:open={plannerOpen}>
		<SheetPlanner who={{ kind: 'realm', id: detail.id }} {input} ontry={onTry} />
	</SheetSection>

	<SheetSection title="About" testid="sheet-about">
		<dl class="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-x-6 gap-y-1 text-sm">
			{#each [['Exp', id.exp.toLocaleString('en-US')], ['Alignment', id.alignment_name], ['Gang', id.gang || 'none'], ['Lives', String(id.lives)], ['Last on', lastOnText(id)], ['Unspent / total CP', `${id.unspent_cp} / ${id.total_cp}`], ['Coins', coinText(id.coins)], ['Attack the calculators assume', 'Normal attack (wielded weapon)']] as [k, v] (k)}
				<div class="flex justify-between gap-2 border-b py-0.5"><dt class="text-muted-foreground">{k}</dt><dd class="tabular-nums">{v}</dd></div>
			{/each}
			<div class="flex justify-between gap-2 border-b py-0.5">
				<dt class="text-muted-foreground">Location</dt>
				<dd><Hint text="Open in the Rooms tab">
					{#snippet children(props)}
						<Button {...props} variant="link" class="{link} tabular-nums" data-testid="sheet-location" onclick={openRoom}>{id.map}/{id.room}</Button>
					{/snippet}
				</Hint></dd>
			</div>
		</dl>
	</SheetSection>

	{#if detail.unmapped.length}
		<div class="border-warning bg-warning/10 rounded-lg border p-3 text-sm" data-testid="sheet-unmapped">
			<div class="text-warning mb-1 font-medium">Unmapped ({detail.unmapped.length})</div>
			<p class="text-muted-foreground mb-1 text-xs">These count in the game but have no place in touchstone's model, so its calculation leaves them out.</p>
			<ul class="space-y-0.5">
				{#each detail.unmapped as u, i (i)}
					<li><span class="font-medium">{u.name}</span> <span class="text-muted-foreground">({u.kind}): {u.reason}</span></li>
				{/each}
			</ul>
		</div>
	{/if}

	{#if detail.sheet_error}
		<ErrorState inline title="No sheet" error={detail.sheet_error} testid="sheet-error" />
	{:else}
		<SheetSection title="Touchstone beside the game" testid="sheet-compare">
			{#snippet actions()}
				<span class="text-muted-foreground text-xs" data-testid="differs-summary">
					{detail.differs === 0 ? 'No differences' : `${detail.differs} differ${detail.differs === 1 ? 's' : ''}`}{odd ? `, ${odd} with no known cause` : ''}
				</span>
			{/snippet}
			<div class="grid items-start gap-x-6 gap-y-3 xl:grid-cols-2">
				{#each groups as g (g.title)}
					<div class="scroll-x">
					<table class="w-full text-sm" data-testid="sheet-{g.title.toLowerCase().replace(/ /g, '-')}">
						<thead>
							<tr class="text-muted-foreground text-[11px] tracking-wide uppercase">
								<th class="py-0.5 text-left font-medium">{g.title}</th><th class="pl-3 text-right font-medium">Touchstone</th><th class="pl-3 text-right font-medium">Game</th>
							</tr>
						</thead>
						<tbody>
							{#each g.rows as r (r.field)}
								<tr class="border-t {r.differs ? 'bg-warning/15' : ''}" data-differs={r.differs} data-field={r.field}>
									<td class="py-0.5"><HintTerm text={r.tip}>{r.label}</HintTerm></td>
									<td class="pl-3 text-right tabular-nums {r.differs ? 'text-warning font-medium' : ''}">{r.touchstone}</td>
									<td class="pl-3 text-right tabular-nums">{r.game}</td>
								</tr>
							{/each}
						</tbody>
					</table>
					</div>
				{/each}
			</div>
			{#if stored.length}
				<p class="text-muted-foreground mt-3 text-xs">
					Also stored by the game (touchstone has no counterpart):
					{#each stored as s, i (s.label)}{i ? ', ' : ' '}{s.label} {s.value}{/each}.
				</p>
			{/if}
		</SheetSection>
	{/if}

	<SheetSection title="Quests" testid="sheet-realm-quests">
		{#snippet actions()}
			<span class="text-muted-foreground text-xs" data-testid="quests-summary">{questsDone} done</span>
		{/snippet}
		<RealmQuestsPanel {detail} />
	</SheetSection>

	<div class="grid items-start gap-3 xl:grid-cols-2">
		<SheetSection title="Inventory" testid="sheet-inventory" count={detail.inventory.length}>
			{#each detail.inventory as it (it.slot)}
				<div class="flex justify-between gap-2 border-b py-0.5 text-sm">
					<Button variant="link" class={link} data-item={it.item} onclick={() => void openItem(it.item)}>{it.name}</Button>
					<span class="text-muted-foreground tabular-nums">{it.readied ? 'readied ' : ''}{it.uses >= 0 ? `${it.uses} uses` : ''}</span>
				</div>
			{:else}
				<EmptyState size="sm" pose="none" testid="sheet-inventory-empty" title="Empty." />
			{/each}
		</SheetSection>
		<SheetSection title="Spells" testid="sheet-spells" count={detail.spellbook.length}>
			<SheetSpells doc={input} learned={detail.spellbook.map((s) => ({ number: s.spell, name: s.name }))} />
		</SheetSection>
		<SheetSection title="Active spells and abilities" testid="sheet-active">
			<h4 class="text-muted-foreground mb-1 text-[11px] font-medium tracking-wide uppercase">Active spells ({detail.active_spells.length})</h4>
			{#each detail.active_spells as s (s.slot)}
				<div class="flex justify-between gap-2 border-b py-0.5 text-sm">
					<Button variant="link" class={link} onclick={() => openSpell(s.spell)}>{s.name}</Button>
					<span class="text-muted-foreground tabular-nums">{s.rounds} rounds{s.bless_slot === null || s.bless_slot === undefined ? ', no bless slot' : ''}</span>
				</div>
			{:else}
				<EmptyState size="sm" pose="none" testid="sheet-active-empty" title="None running." />
			{/each}
			<h4 class={sub}>Abilities ({detail.abilities.length})</h4>
			{#each detail.abilities as a (a.ability)}
				<div class="flex justify-between gap-2 border-b py-0.5 text-sm"><span>{a.name}</span><span class="text-muted-foreground tabular-nums">{a.value}</span></div>
			{:else}
				<EmptyState size="sm" pose="none" testid="sheet-abilities-empty" title="None." />
			{/each}
		</SheetSection>
	</div>

	{#if !detail.sheet_error}
		<SheetSection title="All numbers" testid="sheet-derived" collapsible open={false}><DerivedPanel ev={detail.sheet ?? undefined} /></SheetSection>
	{/if}
</div>
