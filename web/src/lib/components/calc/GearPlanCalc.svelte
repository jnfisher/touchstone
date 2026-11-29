<script lang="ts">
	// The Gear Planner (touchstone's own): the worn gear that does the most for one goal, slot by slot beside what
	// the character wears now, with what each swap is worth, the stats before and after, and where to get it all.
	import * as Dialog from '$lib/components/ui/dialog';
	import { Hint, HintTerm } from '$lib/components/ui/hint';
	import { EmptyState, ErrorState, LoadingState } from '$lib/components/state';
	import { goto } from '$app/navigation';
	import { api, type Item, type Monster } from '$lib/api';
	import { monsterChoices, type MonsterChoice } from '$lib/calc';
	import { evalRequest } from '$lib/character';
	import { getActiveCharacter, getSandboxStore, type ActiveChoice } from '$lib/character.svelte';
	import { itemSlug } from '$lib/detail';
	import { recordPath } from '$lib/recordurl';
	import type { SectionSlug } from '$lib/sections';
	import {
		GEAR_PLAN_DEFAULTS,
		GOALS,
		PLAN_TARGET_FIELDS,
		chanceText,
		changePct,
		changedSlots,
		closedText,
		gearPlanClient,
		gearPlanRequest,
		goalSwings,
		itemNote,
		levelsAheadLabel,
		killList,
		num,
		orderedSlots,
		otherText,
		otherWays,
		planEquipped,
		shopList,
		signed,
		skipItem,
		typedLevelsAhead,
		type GearPlanForm,
		type GoalValue,
		type PlanItem,
		type SlotOrder,
		type Source
	} from '$lib/gearplan';
	import { TARGET_FIELDS, targetFromMonster } from '$lib/weaponsim';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Input } from '$lib/components/ui/input';
	import { SimpleSelect } from '$lib/components/ui/select';
	import { INLINE_LINK_CLASS } from '../detail/view';
	import { useCurrentCharacter } from './current.svelte';
	import { live } from './live.svelte';
	import ToolCharacter from './ToolCharacter.svelte';
	import ToolFrame from './ToolFrame.svelte';
	import { cardCls, headingCls, labelCls } from './styles';
	import WeaponPicker from './WeaponPicker.svelte';

	let form = $state<GearPlanForm>(structuredClone(GEAR_PLAN_DEFAULTS));
	let order = $state<SlotOrder>('slot');
	let picked = $state<number>();
	let showPlan = $state(false);

	let items = $state.raw<Item[]>([]);
	let monsters = $state.raw<Monster[]>([]);
	let loadError = $state<string>();
	$effect(() => {
		let alive = true;
		Promise.all([api.table('items'), api.table('monsters')])
			.then(([i, m]) => {
				if (!alive) return;
				items = i;
				monsters = m;
			})
			.catch((e: unknown) => (loadError = e instanceof Error ? e.message : String(e)));
		return () => (alive = false);
	});
	const monsterList = $derived<MonsterChoice[]>(monsterChoices(monsters));

	// U-040c embeds the planner in the character sheet, where the sheet supplies the page header.
	// `who` names the sheet's character; `onwear` offers "Wear" buttons and receives the worn set to write.
	let {
		embedded = false,
		who,
		onwear,
		wearLabel = 'Wear this set'
	}: { embedded?: boolean; who?: ActiveChoice; onwear?: (equipped: number[]) => void; wearLabel?: string } = $props();
	// who is read once: the sheet keys this component by character
	// svelte-ignore state_referenced_locally
	const current = useCurrentCharacter(who?.kind === 'sandbox' ? { store: getSandboxStore() } : undefined);
	const active = getActiveCharacter();
	// A realm character that is not the active one is planned through the planner's own borrowed copy, so opening a
	// sheet never changes the active character.
	$effect(() => {
		if (who?.kind !== 'realm') return;
		if (who.id !== active.realmId) {
			if (current.override !== who.id) void current.useAnother(who.id);
		} else if (current.override !== undefined) current.clearOverride();
	});
	const charBody = $derived(evalRequest($state.snapshot(current.doc), $state.snapshot(current.options)));

	const calc = live(
		() => (charBody ? gearPlanRequest($state.snapshot(form) as GearPlanForm, charBody) : undefined),
		gearPlanClient.run,
		250
	);
	const plan = $derived(charBody ? calc.result : undefined);
	const swings = $derived(goalSwings(form.goal));
	const goal = $derived(GOALS.find((g) => g.value === form.goal));

	const rows = $derived(plan ? orderedSlots(plan, order) : []);
	const changes = $derived(plan ? changedSlots(plan) : []);
	const selected = $derived(plan?.slots.find((s) => s.slot === picked) ?? changes[0]);
	const kills = $derived(plan ? killList(plan) : []);
	const shops = $derived(plan ? shopList(plan) : []);
	const others = $derived(plan ? otherWays(plan) : []);
	const changedStats = $derived(plan ? plan.stats.filter((s) => s.before !== s.after) : []);
	// The summary names the levels the plan on show was made with (the server echoes the number), not what the form
	// holds while the next answer is on its way. "Any" is not echoed, so that one comes from the form.
	const aheadLabel = $derived(
		plan ? levelsAheadLabel({ levelsAhead: form.levelsAhead === 'any' ? 'any' : plan.level_ahead }, plan.level) : ''
	);
	// On a sheet there is no "use another" line to say that the sheet's character could not be read, and without
	// this the page would say it is planning for good. A plan made from an earlier read stays up.
	const problem = $derived(calc.error ?? loadError ?? (who && !plan ? current.overrideError : undefined));

	// The plan scored exactly this set, so the slots are written as they are.
	function wear(only?: number) {
		if (plan) onwear?.(planEquipped($state.snapshot(current.doc.equipped), plan, only));
	}
	function pickMonster() {
		const m = monsters.find((x) => x.number === form.monster);
		if (m) form.target = targetFromMonster(m);
	}
	/** "Next best": plan again without this slot's pick. */
	function nextBest(slot: number, item: number) {
		form.skipped = skipItem(form.skipped, item);
		picked = slot;
	}
	function toggleLock(slot: number) {
		form.locked = form.locked.includes(slot) ? form.locked.filter((s) => s !== slot) : [...form.locked, slot];
	}

	function open(slug: SectionSlug, id: string | number) {
		void goto(recordPath(slug, id));
	}
	function openItem(n: number) {
		const it = items.find((i) => i.number === n);
		open(it ? itemSlug(it) : 'armour', n);
	}
	function openSource(s: Source) {
		if (s.kind === 'monster' || s.kind === 'chest' || s.kind === 'npc') open('monsters', s.number);
		else if (s.kind === 'shop') open('shops', s.number);
		else if (s.kind === 'room') open('rooms', `${s.map}/${s.number}`);
	}

	const check = 'flex items-center gap-1.5 text-sm';
	const th = 'text-muted-foreground px-2 py-1.5 text-left text-[11px] font-medium tracking-wide uppercase';
	const td = 'px-2 py-1.5 align-top';
	const goalOptions = GOALS.map((g) => ({ value: g.value, label: g.label }));
	const orderOptions = [
		{ value: 'slot', label: 'By slot' },
		{ value: 'gain', label: 'Biggest gain first' }
	];
	const gainCls = (n: number) => (n > 0 ? 'text-positive' : n < 0 ? 'text-destructive' : 'text-muted-foreground');
</script>

{#snippet itemCell(i: PlanItem | null, level: number)}
	{#if i}
		<Button variant="link" class={INLINE_LINK_CLASS} data-item={i.number} onclick={(e) => (e.stopPropagation(), openItem(i.number))}>{i.name}</Button>
		{#if itemNote(i, level)}<span class="text-muted-foreground text-xs"> ({itemNote(i, level)})</span>{/if}
	{:else}
		<span class="text-muted-foreground">(nothing)</span>
	{/if}
{/snippet}

{#snippet body()}
	{#if !charBody && current.override === undefined && who?.kind === 'realm'}
		<!-- A realm character always has a class and race: without them here its input is still being read, or was refused. -->
		{#if active.inputError}
			<ErrorState inline error={active.inputError} testid="gear-error" />
		{:else}
			<LoadingState shape="inline" label="the character" testid="gear-loading" />
		{/if}
	{:else if !charBody && current.override === undefined}
		<div class="{cardCls} text-sm" data-testid="gear-no-character">
			<p class="font-medium">No character is loaded.</p>
			<p class="text-muted-foreground mt-1">
				{#if who}
					Pick a class and race, and the gear that suits this character best is planned here.
				{:else}
					Pick one in the top bar, or give the Sandbox a class and race, and the gear that suits it best is planned here.
				{/if}
			</p>
		</div>
	{:else}
		<section class="{cardCls} flex flex-col gap-3 !p-3" aria-label="Options">
			<div class="flex flex-wrap items-end gap-x-5 gap-y-2">
				<label class="flex flex-col gap-1">
					<span class={labelCls}>Goal</span>
					<Hint text={goal?.hint ?? ''}>
						{#snippet children(props)}
							<SimpleSelect
								{...props}
								data-testid="gear-goal"
								class="w-44"
								options={goalOptions}
								bind:value={() => form.goal, (v) => (form.goal = v as GoalValue)}
							/>
						{/snippet}
					</Hint>
				</label>
				<div class="flex flex-col gap-1.5">
					<span class={labelCls}>Which items</span>
					<div class="flex flex-wrap gap-x-4 gap-y-1">
						<label class={check}>
							<Hint text="Keep items the character's alignment cannot wear">
								{#snippet children(props)}
									<Checkbox {...props} bind:checked={form.ignoreAlignment} data-testid="gear-ignore-alignment" />
								{/snippet}
							</Hint>
							Ignore alignment
						</label>
						<label class={check}>
							<Hint text="Limited items exist in small numbers in the realm">
								{#snippet children(props)}
									<Checkbox {...props} bind:checked={form.includeLimited} data-testid="gear-limited" />
								{/snippet}
							</Hint>
							Limited items
						</label>
						<label class={check}>
							<Hint text="Skip items that no room, shop, monster, chest or script in the data gives">
								{#snippet children(props)}
									<Checkbox {...props} bind:checked={form.onlyObtainable} data-testid="gear-obtainable" />
								{/snippet}
							</Hint>
							Obtainable only
						</label>
						<label class={check}>
							<Hint text="Fill the second wrist slot too">
								{#snippet children(props)}
									<Checkbox {...props} bind:checked={form.secondWrist} data-testid="gear-second-wrist" />
								{/snippet}
							</Hint>
							Second wrist
						</label>
					</div>
					<div class="flex flex-col gap-1 text-sm">
						<div class="flex flex-wrap items-center gap-2">
							<label for="gear-levels-ahead" class="text-muted-foreground text-xs">Levels ahead</label>
							<Input
								id="gear-levels-ahead"
								numeric
								inputmode="numeric"
								autocomplete="off"
								data-testid="gear-levels-ahead"
								placeholder={form.levelsAhead === 'any' ? 'any' : 'none'}
								class="w-20"
								maxlength={3}
								value={form.levelsAhead === 'any' || form.levelsAhead === 0 ? '' : String(form.levelsAhead)}
								oninput={(e) => (form.levelsAhead = typedLevelsAhead(e.currentTarget.value))}
								onchange={(e) => (e.currentTarget.value = form.levelsAhead === 'any' || form.levelsAhead === 0 ? '' : String(form.levelsAhead))}
							/>
							<Button variant="outline" size="sm" data-testid="gear-levels-ahead-5" onclick={() => (form.levelsAhead = 5)}>+5</Button>
							<Button variant="outline" size="sm" data-testid="gear-levels-ahead-10" onclick={() => (form.levelsAhead = 10)}>+10</Button>
							<!-- Any shows nowhere but the box's placeholder, so the button says it is on, and a second click takes it off. -->
							<Button
								variant={form.levelsAhead === 'any' ? 'default' : 'outline'}
								size="sm"
								aria-pressed={form.levelsAhead === 'any'}
								data-testid="gear-levels-ahead-any"
								onclick={() => (form.levelsAhead = form.levelsAhead === 'any' ? 0 : 'any')}>Any</Button
							>
						</div>
						<span class="text-muted-foreground text-xs">Keeps items that need up to that many levels more. The stats still use the character's level as it is now.</span>
					</div>
				</div>
				<div class="flex flex-col gap-1">
					<span class={labelCls}>Must keep</span>
					<div class="flex flex-wrap items-center gap-2">
						<label class="flex items-center gap-1 text-sm">
							<span class="text-muted-foreground text-xs">AC at least</span>
							<Hint text="The set must keep at least this armour class; empty for no limit">
								{#snippet children(props)}
									<Input {...props} type="text" numeric inputmode="numeric" autocomplete="off" bind:value={form.minAc} data-testid="gear-min-ac" class="w-16" />
								{/snippet}
							</Hint>
						</label>
						<label class="flex items-center gap-1 text-sm">
							<span class="text-muted-foreground text-xs">Weight at most %</span>
							<Hint text="The set must stay at or under this share of the weight limit, in percent; empty for no limit">
								{#snippet children(props)}
									<Input {...props} type="text" numeric inputmode="numeric" autocomplete="off" bind:value={form.maxEncum} data-testid="gear-max-encum" class="w-16" />
								{/snippet}
							</Hint>
						</label>
					</div>
				</div>
			</div>
			{#if swings}
				<div class="flex flex-col gap-1">
					<span class={labelCls}>Target</span>
					<div class="flex flex-wrap items-center gap-2">
						<div class="w-52">
							<WeaponPicker choices={monsterList} bind:value={form.monster} label="" noun="monster" testid="gear-monster" clearable onchoose={pickMonster} />
						</div>
						{#each TARGET_FIELDS.filter((f) => PLAN_TARGET_FIELDS.includes(f.key)) as f (f.key)}
							<label class="flex items-center gap-1 text-sm">
								<span class="text-muted-foreground text-xs">{f.label}</span>
								<Hint text={f.hint}>
									{#snippet children(props)}
										<Input {...props} type="text" numeric inputmode="numeric" autocomplete="off" bind:value={form.target[f.key]} data-testid="gear-target-{f.key}" class="w-16" />
									{/snippet}
								</Hint>
							</label>
						{/each}
					</div>
				</div>
			{/if}
		</section>

		{#if problem}
			<ErrorState inline error={problem} testid="gear-error" />
		{:else if !plan}
			<LoadingState working verb="Planning" label="the gear" testid="gear-planning" />
		{:else}
			<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
				<span class="text-sm" data-testid="gear-summary">
					<span class="text-muted-foreground">{plan.metric}</span>
					<span class="font-semibold font-mono tabular-nums">{num(plan.before)} to {num(plan.after)}</span>
					{#if changePct(plan.before, plan.after)}<span class="text-positive font-mono tabular-nums">{changePct(plan.before, plan.after)}</span>{/if}
					{#if aheadLabel}<span class="text-muted-foreground" data-testid="gear-levels-label">{aheadLabel},</span>{/if}
					<span class="text-muted-foreground">
						with {changes.length} {changes.length === 1 ? 'change' : 'changes'}; {plan.evaluations.toLocaleString('en-US')} sets tried from {plan.candidates} items in {Math.round(plan.elapsed_ms)} ms
					</span>
				</span>
				<div class="ml-auto flex items-center gap-2">
					<label class="flex items-center gap-1 text-sm">
						<span class="text-muted-foreground text-xs">Order</span>
						<SimpleSelect
							data-testid="gear-order"
							class="w-44"
							options={orderOptions}
							bind:value={() => order, (v) => (order = v as SlotOrder)}
						/>
					</label>
					{#if onwear}
						<Button size="sm" disabled={changes.length === 0} onclick={() => wear()} data-testid="gear-wear-all">{wearLabel}</Button>
					{/if}
					<Button size="sm" disabled={changes.length === 0} onclick={() => (showPlan = true)} data-testid="gear-where">Where to get it</Button>
				</div>
			</div>
			{#if plan.skipped.length}
				<div class="flex flex-wrap items-center gap-1.5 text-xs" data-testid="gear-skipped">
					<span class="text-muted-foreground">Planned without:</span>
					{#each plan.skipped as sk (sk.number)}
						<Hint text="Allow {sk.name} again">
							{#snippet children(props)}
								<Button
									{...props}
									variant="ghost"
									size="sm"
									class="bg-muted border-border h-auto px-2 py-0.5 text-xs"
									data-item={sk.number}
									onclick={() => (form.skipped = form.skipped.filter((n) => n !== sk.number))}
								>
									{sk.name} ×
								</Button>
							{/snippet}
						</Hint>
					{/each}
					<Button variant="link" class={INLINE_LINK_CLASS} data-testid="gear-skipped-clear" onclick={() => (form.skipped = [])}>Allow all again</Button>
				</div>
			{/if}
			{#each plan.unmet as u (u)}
				<ErrorState inline error="Nothing this character can wear meets the limit: {u}." testid="gear-unmet" />
			{/each}

			<div class="grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,3fr)_minmax(18rem,2fr)]">
				<div class="bg-card overflow-x-auto rounded-md border lg:min-h-0 lg:overflow-auto">
					<table class="w-full border-collapse text-[13px]" data-testid="gear-slots">
						<thead class="bg-muted sticky top-0 z-10">
							<tr>
								<th class={th}><HintTerm text="Leave this slot as it is">Lock</HintTerm></th>
								<th class={th}>Slot</th>
								<th class={th}>Now</th>
								<th class={th}>Suggested</th>
								<th class="{th} text-right"><HintTerm text="What this swap alone adds to the goal on today's gear">Gain</HintTerm></th>
							</tr>
						</thead>
						<tbody>
							{#each rows as s (s.slot)}
								{@const fixed = s.closed !== null && s.closed !== 'locked'}
								<tr
									class="hover:bg-accent/60 cursor-pointer border-t {selected?.slot === s.slot ? 'bg-accent' : ''} {s.changed ? '' : 'text-muted-foreground'}"
									data-testid="gear-slot-{s.slot}"
									onclick={() => (picked = s.slot)}
								>
									<td class={td}>
										{#if !fixed}
											<Checkbox
												checked={form.locked.includes(s.slot)}
												aria-label="Lock {s.name}"
												onclick={(e: MouseEvent) => e.stopPropagation()}
												onCheckedChange={() => toggleLock(s.slot)}
											/>
										{/if}
									</td>
									<td class="{td} whitespace-nowrap">{s.name}</td>
									<td class={td}>{@render itemCell(s.current, plan.level)}</td>
									<td class={td}>
										{#if s.changed}
											<span class="flex items-start justify-between gap-2">
												<span class="text-foreground">{@render itemCell(s.suggested, plan.level)}</span>
												{#if onwear}
													<Button
														variant="outline"
														size="sm"
														class="h-auto shrink-0 px-1.5 py-0.5 text-xs"
														data-testid="gear-wear-{s.slot}"
														onclick={(e) => (e.stopPropagation(), wear(s.slot))}
													>
														Wear
													</Button>
												{/if}
												{#if s.suggested}
													{@const pick = s.suggested}
													<Hint text="Plan again without {pick.name}: the next best for this slot. Click again to go further down the list.">
														{#snippet children(props)}
															<Button
																{...props}
																variant="outline"
																size="sm"
																class="h-auto shrink-0 px-1.5 py-0.5 text-xs"
																data-testid="gear-next-{s.slot}"
																onclick={(e) => (e.stopPropagation(), nextBest(s.slot, pick.number))}
															>
																Next best
															</Button>
														{/snippet}
													</Hint>
												{/if}
											</span>
										{:else if s.closed}
											<span class="text-xs">{closedText(s.closed)}</span>
										{:else}
											<span class="text-xs">keep</span>
										{/if}
									</td>
									<td class="{td} num {s.changed ? gainCls(s.gain) : ''}">{s.changed ? signed(s.gain) : ''}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>

				<div class="flex flex-col gap-3 lg:min-h-0 lg:overflow-auto">
					{#if selected}
						<section class="{cardCls} !p-3 text-[13px]" data-testid="gear-detail">
							<h3 class="mb-1 text-sm font-semibold">{selected.name}</h3>
							{#if selected.changed}
								<dl class="mb-2 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5">
									<dt class="text-muted-foreground">Wear</dt>
									<dd>
										{@render itemCell(selected.suggested, plan.level)}
										{#if selected.suggested}
											<div class="text-muted-foreground text-xs">
												AC {num(selected.suggested.armour_class / 10)}, DR {num(selected.suggested.damage_resist / 10)}, weight {selected.suggested.encum}
											</div>
										{/if}
									</dd>
									<dt class="text-muted-foreground">In place of</dt>
									<dd>{@render itemCell(selected.current, plan.level)}</dd>
									<dt class="text-muted-foreground"><HintTerm text="What this swap alone adds on today's gear">On its own</HintTerm></dt>
									<dd><span class="font-mono tabular-nums {gainCls(selected.gain)}">{signed(selected.gain)}</span> {plan.metric.toLowerCase()}</dd>
								</dl>
								{#if selected.acquisition}
									<h4 class={headingCls}>Where to get it</h4>
									{#if selected.acquisition.sources.length}
										<ul class="mb-2 flex flex-col gap-0.5">
											{#each selected.acquisition.sources as src, k (k)}
												<li>
													{#if src.kind === 'monster'}
														Kill <Button variant="link" class={INLINE_LINK_CLASS} onclick={() => openSource(src)}>{src.name}</Button>: {chanceText(src)}
													{:else if src.kind === 'chest'}
														Kill <Button variant="link" class={INLINE_LINK_CLASS} onclick={() => openSource(src)}>{src.name}</Button> for
														{src.chest_name}: {chanceText(src)}
													{:else if src.kind === 'shop'}
														Buy at <Button variant="link" class={INLINE_LINK_CLASS} onclick={() => openSource(src)}>{src.name}</Button>{src.one_time ? ' (not restocked)' : ''}
													{:else if src.kind === 'script'}
														{otherText(src)}
													{:else}
														<Button variant="link" class={INLINE_LINK_CLASS} onclick={() => openSource(src)}>{otherText(src)}</Button>
													{/if}
												</li>
											{/each}
										</ul>
										{#if selected.acquisition.more}<p class="text-muted-foreground text-xs">{selected.acquisition.more} more not shown; the item's own page lists them all.</p>{/if}
									{:else}
										<EmptyState size="sm" pose="none" testid="gear-source-empty" title="Nothing in the data says where this comes from." />
									{/if}
								{/if}
							{:else}
								<EmptyState
									size="sm"
									pose="none"
									testid="gear-slot-empty"
									title={selected.closed ? `Left alone: ${closedText(selected.closed)}.` : 'Nothing offered here does more for this goal than what is worn.'}
								/>
							{/if}
							{#if selected.alternatives.length}
								<h4 class={headingCls}>Next best here</h4>
								<ul class="flex flex-col gap-0.5">
									{#each selected.alternatives as a (a.item.number)}
										<li class="flex justify-between gap-3">
											<span>{@render itemCell(a.item, plan.level)}</span>
											<span class="font-mono tabular-nums {gainCls(a.delta)}"><HintTerm text="{plan.metric} with this item in the suggested set, against the suggestion">{signed(a.delta)}</HintTerm></span>
										</li>
									{/each}
								</ul>
							{/if}
						</section>
					{/if}
					<section class="{cardCls} !p-3 text-[13px]" data-testid="gear-stats">
						<h3 class={headingCls}>What changes</h3>
						{#if changedStats.length}
							<div class="scroll-x">
							<table class="w-full border-collapse">
								<tbody>
									{#each changedStats as st (st.label)}
										<tr class="border-b last:border-0">
											<td class="py-0.5">{st.label}</td>
											<td class="text-muted-foreground py-0.5 num">{num(st.before)}</td>
											<td class="py-0.5 num">{num(st.after)}</td>
											<td class="w-16 py-0.5 num {st.label === 'Weight carried' || st.label === 'Encumbrance %' ? 'text-muted-foreground' : gainCls(st.after - st.before)}">{signed(Number((st.after - st.before).toFixed(1)))}</td>
										</tr>
									{/each}
								</tbody>
							</table>
							</div>
						{:else}
							<p class="text-muted-foreground">The gear worn now is already the best found for this goal.</p>
						{/if}
						<p class="text-muted-foreground mt-2 text-xs">
							Each set is judged by the character's full sheet, so weight, strength and accuracy count for what they do. The search improves one slot at a time until no swap helps; a pair of items that only pays off together can be missed.
						</p>
					</section>
				</div>
			</div>
		{/if}
	{/if}
{/snippet}

{#if embedded}
	<!-- Embedded in the character sheet: no frame header, the sheet already names the page. -->
	<div class="flex min-h-0 flex-col gap-2" data-testid="calc-gear-plan">
		{#if !who}<ToolCharacter {current} ready={charBody !== undefined} prefix="gear" />{/if}
		{@render body()}
	</div>
{:else}
	<ToolFrame slug="gear-plan" testid="calc-gear-plan" layout="stack" class="overflow-auto lg:overflow-hidden" {current} ready={charBody !== undefined} prefix="gear">
		{@render body()}
	</ToolFrame>
{/if}

<!-- open only while there is a plan to show, so a plan that goes away never leaves an empty, untitled dialog -->
<Dialog.Root bind:open={() => showPlan && plan !== undefined, (o) => (showPlan = o)}>
	<Dialog.Content class="max-h-[85vh] max-w-3xl gap-3 p-4 text-[13px]" data-testid="gear-where-dialog" aria-describedby={undefined}>
		{#if plan}
			<Dialog.Title>Where to get the suggested gear</Dialog.Title>
			<!-- padded (and pulled back) so this scrolling box does not clip the focus ring of a first-column link -->
			<div class="-m-1 flex min-h-0 flex-col gap-4 overflow-auto p-1">
				<section data-testid="gear-kill-list">
					<h3 class={headingCls}>Kill list ({kills.length} {kills.length === 1 ? 'monster' : 'monsters'})</h3>
					{#if kills.length}
						<div class="scroll-x">
						<table class="w-full border-collapse">
							<tbody>
								{#each kills as k (k.monster)}
									<tr class="border-b align-top last:border-0">
										<td class="w-56 py-1 pr-3">
											<Button variant="link" class={INLINE_LINK_CLASS} onclick={() => open('monsters', k.monster)}>{k.name}</Button>
										</td>
										<td class="py-1">
											{#each k.drops as d (d.item)}
												<div>
													<Button variant="link" class={INLINE_LINK_CLASS} data-item={d.item} onclick={() => openItem(d.item)}>{d.itemName}</Button>
													<span class="text-muted-foreground">({d.slot})</span>:
													<span class="font-mono tabular-nums">{chanceText(d)}</span>{#if d.chestName}<span class="text-muted-foreground">, in {d.chestName}</span>{/if}
												</div>
											{/each}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
						</div>
					{:else}
						<EmptyState size="sm" pose="none" testid="gear-monsters-empty" title="No monster drops any of the suggested items." />
					{/if}
				</section>
				<section data-testid="gear-shop-list">
					<h3 class={headingCls}>Shops ({shops.length})</h3>
					{#if shops.length}
						<div class="scroll-x">
						<table class="w-full border-collapse">
							<tbody>
								{#each shops as s (s.shop)}
									<tr class="border-b align-top last:border-0">
										<td class="w-56 py-1 pr-3"><Button variant="link" class={INLINE_LINK_CLASS} onclick={() => open('shops', s.shop)}>{s.name}</Button></td>
										<td class="py-1">
											{#each s.items as i (i.item)}
												<div>
													<Button variant="link" class={INLINE_LINK_CLASS} data-item={i.item} onclick={() => openItem(i.item)}>{i.itemName}</Button>
													<span class="text-muted-foreground">({i.slot}{i.oneTime ? ', not restocked' : ''})</span>
												</div>
											{/each}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
						</div>
					{:else}
						<EmptyState size="sm" pose="none" testid="gear-shops-empty" title="No shop sells any of the suggested items." />
					{/if}
				</section>
				{#if others.length}
					<section data-testid="gear-other-list">
						<h3 class={headingCls}>Found, given or scripted</h3>
						<div class="scroll-x">
						<table class="w-full border-collapse">
							<tbody>
								{#each others as w (w.item)}
									<tr class="border-b align-top last:border-0">
										<td class="w-56 py-1 pr-3">
											<Button variant="link" class={INLINE_LINK_CLASS} data-item={w.item} onclick={() => openItem(w.item)}>{w.itemName}</Button>
											<span class="text-muted-foreground">({w.slot})</span>
										</td>
										<td class="py-1">
											{#if w.nothing}
												<span class="text-muted-foreground">Nothing in the data says where this comes from.</span>
											{/if}
											{#each w.sources as src, k (k)}
												<div>
													{#if src.kind === 'script'}{otherText(src)}{:else}<Button variant="link" class={INLINE_LINK_CLASS} onclick={() => openSource(src)}>{otherText(src)}</Button>{/if}
												</div>
											{/each}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
						</div>
					</section>
				{/if}
				<p class="text-muted-foreground text-xs">
					Kills are the average to expect at the drop chance shown; a chest's chance is the monster's chance to drop the chest times the item's chance inside it. An item with several sources appears under each. Up to six sources of each kind are listed for an item.
				</p>
			</div>
			<div class="flex justify-end">
				<Button size="sm" variant="outline" onclick={() => (showPlan = false)} data-testid="gear-where-close">Close</Button>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
