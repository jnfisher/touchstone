<script lang="ts">
	// The Weapon Simulator (touchstone's own): the best weapons for the character in use, by simulated damage.
	// Regular rounds (attack and bash) and backstab rounds are simulated apart and listed in their own views; the
	// selected weapon's spread, MME's figure beside the simulated one, and its item pane sit on the right.
	import { Hint, HintTerm } from '$lib/components/ui/hint';
	import { EmptyState, ErrorState, LoadingState } from '$lib/components/state';
	import { pickOne } from '$lib/states';
	import { goto } from '$app/navigation';
	import { untrack } from 'svelte';
	import { api, type Item, type Monster } from '$lib/api';
	import { monsterChoices, weaponChoices, type MonsterChoice, type WeaponChoice } from '$lib/calc';
	import { evalRequest } from '$lib/character';
	import { paneClient, type Pane } from '$lib/detail';
	import { recordPath } from '$lib/recordurl';
	import { DEFAULT_FILTER } from '$lib/globalfilter';
	import DataGrid from '$lib/grid/DataGrid.svelte';
	import {
		CANDIDATE_CHOICES,
		MAX_PINNED,
		MODE_LABEL,
		ROUND_CHOICES,
		TARGET_FIELDS,
		WEAPON_SIM_DEFAULTS,
		bestRegular,
		killText,
		rowNote,
		signedPct,
		targetFromMonster,
		toggleBuff,
		versusEquipped,
		viewMode,
		viewRows,
		weaponSimClient,
		weaponSimColumns,
		weaponSimRequest,
		type ModeKey,
		type SimBuff,
		type SimMode,
		type SimView,
		type WeaponSimForm,
		type WeaponSimRow
	} from '$lib/weaponsim';
	import { DetailView, INLINE_LINK_CLASS } from '../detail';
	import SplitPane from '../SplitPane.svelte';
	import ToolFrame from './ToolFrame.svelte';
	import { useCurrentCharacter } from './current.svelte';
	import { live } from './live.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Input } from '$lib/components/ui/input';
	import { SimpleSelect } from '$lib/components/ui/select';
	import { cardCls, headingCls, labelCls } from './styles';
	import WeaponPicker from './WeaponPicker.svelte';

	let form = $state<WeaponSimForm>(structuredClone(WEAPON_SIM_DEFAULTS));
	let view = $state<SimView>('regular');
	let picked = $state<number>();
	let search = $state('');
	let shown = $state(0);
	let gridWidth = $state<number>();
	let collapsed = $state(false);
	let detailOpen = $state(false);
	let pin = $state<number | null>(null);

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
	const weapons = $derived<WeaponChoice[]>(weaponChoices(items));
	const monsterList = $derived<MonsterChoice[]>(monsterChoices(monsters));

	const current = useCurrentCharacter();
	// The evaluate body of the character in use; undefined until it has a class and a race.
	const charBody = $derived(evalRequest($state.snapshot(current.doc), $state.snapshot(current.options)));

	const calc = live(
		() => (charBody ? weaponSimRequest($state.snapshot(form) as WeaponSimForm, charBody) : undefined),
		weaponSimClient.run,
		200
	);
	const result = $derived(charBody ? calc.result : undefined);
	// The last run's buffs, kept while the next one runs so the switches do not blink.
	let buffs = $state.raw<SimBuff[]>([]);
	let offHand = $state.raw<{ number: number; name: string } | null>(null);
	$effect(() => {
		if (!result) return;
		buffs = result.buffs ?? [];
		offHand = result.off_hand ?? null;
	});
	// Another character's spells are not this one's to skip.
	$effect(() => {
		void current.doc.name;
		untrack(() => {
			if (form.skipBuffs.length) form.skipBuffs = [];
		});
	});

	// A character whose class and race cannot backstab has nothing to show in that view.
	$effect(() => {
		if (result && !result.can_backstab && view === 'backstab') view = 'regular';
	});

	const rows = $derived(result ? viewRows(result, view) : []);
	const columns = $derived(result ? weaponSimColumns(view, result) : []);
	const selected = $derived(rows.find((r) => r.number === picked));
	// Nothing picked yet, or the pick left the list: show the view's best weapon.
	$effect(() => {
		if (!rows.length || rows.some((r) => r.number === picked)) return;
		const v = untrack(() => view);
		picked = rows.reduce((a, b) => ((viewMode(b, v)?.sim.mean ?? 0) > (viewMode(a, v)?.sim.mean ?? 0) ? b : a)).number;
	});

	/** Switching views starts at that view's best weapon. */
	function show(v: SimView) {
		if (v === view) return;
		view = v;
		picked = undefined;
	}
	function pickMonster() {
		const m = monsters.find((x) => x.number === form.monster);
		if (m) form.target = targetFromMonster(m);
	}
	function addPin() {
		if (pin !== null && !form.pinned.includes(pin) && form.pinned.length < MAX_PINNED) form.pinned = [...form.pinned, pin];
		pin = null;
	}
	const pinnedNames = $derived(
		form.pinned.map((n) => ({ number: n, name: items.find((i) => i.number === n)?.name ?? `#${n}` }))
	);

	// ---- the selected weapon's item pane (MME's detail text, where it comes from) ----
	let pane = $state.raw<Pane>();
	let paneError = $state<string>();
	$effect(() => {
		const n = selected?.number;
		const body = charBody;
		if (n === undefined || !body) {
			pane = undefined;
			return;
		}
		const ctl = new AbortController();
		const timer = setTimeout(() => {
			paneClient
				.pane('items', n, { character: body, global_filter: { ...DEFAULT_FILTER, use_character: true }, options: {} }, ctl.signal)
				.then((p) => {
					pane = p;
					paneError = undefined;
				})
				.catch((e: unknown) => {
					if (!ctl.signal.aborted) paneError = e instanceof Error ? e.message : String(e);
				});
		}, 100);
		return () => {
			clearTimeout(timer);
			ctl.abort();
		};
	});
	const livePane = $derived(pane && pane.number === selected?.number ? pane : undefined);

	function openInWeapons(n: number) {
		void goto(recordPath('weapons', n));
	}

	const MODES: ModeKey[] = ['attack', 'bash', 'backstab'];
	const modesOf = (r: WeaponSimRow) =>
		MODES.map((k) => ({ key: k, mode: r[k] })).filter((m): m is { key: ModeKey; mode: SimMode } => m.mode !== null);
	/** The widest round among the weapon's attacks, so their spread bars share one scale. */
	const scaleOf = (r: WeaponSimRow) => Math.max(1, ...modesOf(r).map((m) => m.mode.sim.max));
	const pct = (n: number, of: number) => `${Math.min(100, (n / of) * 100)}%`;

	const check = 'flex items-center gap-1.5 text-sm';
	const th = 'text-muted-foreground px-2 py-1 text-right text-[11px] font-medium tracking-wide uppercase';
	const td = 'px-2 py-1 num';
	const candidateOptions = CANDIDATE_CHOICES.map((n) => ({ value: String(n), label: `Top ${n}` }));
	const roundOptions = ROUND_CHOICES.map((n) => ({ value: String(n), label: n.toLocaleString('en-US') }));
</script>

<ToolFrame slug="weapon-sim" testid="calc-weapon-sim" layout="stack" {current} ready={charBody !== undefined} prefix="wsim">

	{#if !charBody && current.override === undefined}
		<div class="{cardCls} text-sm" data-testid="wsim-no-character">
			<p class="font-medium">No character is loaded.</p>
			<p class="text-muted-foreground mt-1">
				Pick one in the top bar, or give the Sandbox a class and race, and the best weapons for it are listed here.
			</p>
		</div>
	{:else}
		<section class="{cardCls} flex flex-col gap-3 !p-3" aria-label="Options">
			<div class="flex flex-wrap items-end gap-x-5 gap-y-2">
				<div class="flex flex-col gap-1.5">
					<span class={labelCls}>Which weapons</span>
					<div class="flex flex-wrap gap-x-4 gap-y-1">
						<label class={check}>
							<Hint text="Keep weapons above the character's level, to plan ahead. Damage still uses the character's stats as they are now.">
								{#snippet children(props)}
									<Checkbox {...props} bind:checked={form.ignoreLevel} data-testid="wsim-ignore-level" />
								{/snippet}
							</Hint>
							Ignore level
						</label>
						<label class={check}>
							<Hint text="Keep weapons the character's alignment cannot wield">
								{#snippet children(props)}
									<Checkbox {...props} bind:checked={form.ignoreAlignment} data-testid="wsim-ignore-alignment" />
								{/snippet}
							</Hint>
							Ignore alignment
						</label>
						<label class={check}>
							<Hint text="Limited items exist in small numbers in the realm">
								{#snippet children(props)}
									<Checkbox {...props} bind:checked={form.includeLimited} data-testid="wsim-limited" />
								{/snippet}
							</Hint>
							Limited items
						</label>
						<label class={check}>
							<Hint text="Skip weapons that no room, shop, monster, chest or script in the data gives: leftovers such as test items">
								{#snippet children(props)}
									<Checkbox {...props} bind:checked={form.onlyObtainable} data-testid="wsim-obtainable" />
								{/snippet}
							</Hint>
							Obtainable only
						</label>
					</div>
				</div>
				<div class="flex flex-col gap-1">
					<span class={labelCls}>Target</span>
					<div class="flex flex-wrap items-center gap-2">
						<div class="w-52">
							<WeaponPicker
								choices={monsterList}
								bind:value={form.monster}
								label=""
								noun="monster"
								testid="wsim-monster"
								clearable
								onchoose={pickMonster}
							/>
						</div>
						{#each TARGET_FIELDS as f (f.key)}
							<label class="flex items-center gap-1 text-sm">
								<span class="text-muted-foreground text-xs">{f.label}</span>
								<Hint text={f.hint}>
									{#snippet children(props)}
										<Input
											{...props}
											type="text"
											numeric
											inputmode="numeric"
											autocomplete="off"
											bind:value={form.target[f.key]}
											data-testid="wsim-target-{f.key}"
											class="w-16"
										/>
									{/snippet}
								</Hint>
							</label>
						{/each}
					</div>
				</div>
			</div>
			<div class="flex flex-wrap items-end gap-x-5 gap-y-2">
				<label class="flex flex-col gap-1">
					<span class={labelCls}>Shortlist</span>
					<Hint text="How many of the best weapons by each attack are simulated; the rest are ruled out by the averaged damage formula">
						{#snippet children(props)}
							<SimpleSelect
								{...props}
								data-testid="wsim-candidates"
								class="w-28"
								options={candidateOptions}
								bind:value={() => String(form.candidates), (v) => (form.candidates = Number(v))}
							/>
						{/snippet}
					</Hint>
				</label>
				<label class="flex flex-col gap-1">
					<span class={labelCls}>Rounds</span>
					<Hint text="Rounds rolled for each attack of each weapon; more is steadier and slower">
						{#snippet children(props)}
							<SimpleSelect
								{...props}
								data-testid="wsim-rounds"
								class="w-28"
								options={roundOptions}
								bind:value={() => String(form.rounds), (v) => (form.rounds = Number(v))}
							/>
						{/snippet}
					</Hint>
				</label>
				<Hint text="Roll again with new dice (seed {form.seed}); a small change between rolls is the simulation's noise">
					{#snippet children(props)}
						<Button
							{...props}
							variant="outline"
							size="sm"
							data-testid="wsim-reroll"
							onclick={() => (form.seed = Math.floor(Math.random() * 0xffffff) + 1)}
						>
							Roll again
						</Button>
					{/snippet}
				</Hint>
				<div class="flex flex-col gap-1">
					<span class={labelCls}>Always include</span>
					<div class="flex flex-wrap items-center gap-2">
						<div class="w-56">
							<WeaponPicker choices={weapons} bind:value={pin} label="" testid="wsim-pin" onchoose={addPin} />
						</div>
						{#each pinnedNames as p (p.number)}
							<Hint text="Stop including {p.name}">
								{#snippet children(props)}
									<Button
										{...props}
										variant="ghost"
										size="sm"
										class="bg-muted h-auto border-border px-2 py-0.5 text-xs"
										data-item={p.number}
										onclick={() => (form.pinned = form.pinned.filter((n) => n !== p.number))}
									>
										{p.name} ×
									</Button>
								{/snippet}
							</Hint>
						{/each}
					</div>
				</div>
			</div>
			<div class="flex flex-col gap-1.5" data-testid="wsim-buffs">
				<span class={labelCls}>Buffs</span>
				{#if buffs.length}
					<div class="flex flex-wrap gap-x-4 gap-y-1">
						{#each buffs as b (b.number)}
							<label class={check}>
								<Hint text="Count {b.name} in the damage; untick to see the weapons without it">
									{#snippet children(props)}
										<Checkbox
											{...props}
											checked={!form.skipBuffs.includes(b.number)}
											onCheckedChange={(on) => (form.skipBuffs = toggleBuff(form.skipBuffs, b.number, on === true))}
											data-testid="wsim-buff-{b.number}"
										/>
									{/snippet}
								</Hint>
								{b.name}
							</label>
						{/each}
					</div>
				{:else}
					<p class="text-muted-foreground text-xs">
						None. The character's bless spells on the Character tab count here, such as speed or frenzy.
					</p>
				{/if}
				<p class="text-muted-foreground text-xs" data-testid="wsim-off-hand">
					{#if offHand}
						Ranked on each weapon's own damage: {offHand.name} in the off-hand is left out for every weapon, so
						two-handed weapons are not marked down for it.
					{:else}
						Ranked on each weapon's own damage; an off-hand item would be left out.
					{/if}
				</p>
			</div>
		</section>

		<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
			<!-- both buttons re-rank the one grid below, so this is a pressed-button group, not a tab list -->
			<div class="flex" role="group" aria-label="Rounds to rank by">
				<Button variant={view === 'regular' ? 'secondary' : 'ghost'} size="sm" aria-pressed={view === 'regular'} data-testid="wsim-view-regular" onclick={() => show('regular')}>
					Regular rounds
				</Button>
				{#if result && !result.can_backstab}
					<!-- the button is disabled, and a disabled button takes no pointer events or focus: the reason sits on a wrapper -->
					<Hint text="This character's class and race cannot backstab">
						{#snippet children(props)}
							<span {...props} class="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">{@render backstabButton()}</span>
						{/snippet}
					</Hint>
				{:else}
					{@render backstabButton()}
				{/if}
			</div>
			<Input type="search" placeholder="Search..." aria-label="Search weapons" bind:value={search} class="w-full sm:w-48" />
			<span class="text-muted-foreground text-sm font-mono tabular-nums" data-testid="wsim-summary">
				{#if result}
					{shown} shown: simulated {result.simulated} of {result.usable} usable weapons, {result.rounds.toLocaleString('en-US')} rounds each, in {result.elapsed_ms < 10 ? result.elapsed_ms.toFixed(1) : Math.round(result.elapsed_ms)} ms
				{/if}
			</span>
			<Button
				variant="outline"
				size="sm"
				class="ml-auto hidden md:inline-flex"
				aria-pressed={!collapsed}
				onclick={() => (collapsed = !collapsed)}
			>
				{collapsed ? 'Show details' : 'Hide details'}
			</Button>
		</div>

		<div class="relative min-h-0 flex-1">
			{#if calc.error || loadError}
				<ErrorState inline error={calc.error ?? loadError ?? ''} testid="wsim-error" />
			{:else if !result}
				<LoadingState working verb="Simulating" label="the weapons" testid="wsim-working" />
			{:else if !rows.length}
				<EmptyState
					size="sm"
					pose="none"
					testid="wsim-empty"
					title={view === 'backstab' ? 'No weapon this character can wield has backstab accuracy.' : 'No weapon this character can wield deals damage to this target.'}
				/>
			{:else}
				<SplitPane storageKey="touchstone.split.weapon-sim" autoWidth={gridWidth === undefined ? undefined : Math.min(gridWidth, 900)} bind:collapsed bind:detailOpen detailTitle={selected?.name ?? 'Weapon'}>
					{#snippet left()}
						{#key view}
							<div class="h-full" data-item-rows>
							<DataGrid
								{rows}
								columnDefs={columns}
								getRowId={(r: WeaponSimRow) => String(r.number)}
								selectedId={picked === undefined ? undefined : String(picked)}
								quickFilter={search}
								storageKey="weapon-sim-{view}"
								rowState={(r: WeaponSimRow) => (r.needs_level || r.wrong_alignment || r.unobtainable ? 'muted' : undefined)}
								onSelect={(r: WeaponSimRow) => (picked = r.number)}
								onRowClick={() => (detailOpen = true)}
								onRowDoubleClick={(r: WeaponSimRow) => openInWeapons(r.number)}
								onCount={(n) => (shown = n)}
								onWidth={(w) => (gridWidth = w)}
							/>
							</div>
						{/key}
					{/snippet}
					{#snippet right()}
						{#if selected}
							{@const r = selected}
							{@const scale = scaleOf(r)}
							{@const versus = versusEquipped(r, result, view)}
							<DetailView
								kind="items"
								slug="weapons"
								number={r.number}
								title={r.name}
								pane={livePane}
								error={paneError}
								hasCharacter
								openHref={recordPath('weapons', r.number)}
							>
								{#snippet before()}
									<section class="mb-4" data-testid="wsim-detail">
										<p class="mb-2">
											{r.min}-{r.max} damage, speed {r.speed}, {r.two_handed ? 'two-handed' : 'one-handed'}{r.str_req ? `, ${r.str_req} strength` : ''}{r.level ? `, level ${r.level}` : ''}{rowNote(r, result.level) ? ` (${rowNote(r, result.level)})` : ''}.
											{#if versus !== undefined && !r.equipped}
												<span class={Math.round(versus) >= 0 ? 'text-positive' : 'text-destructive'}>{signedPct(versus)}</span> against the weapon in hand in {view === 'backstab' ? 'backstab' : 'regular'} rounds.
											{/if}
											<Button variant="link" class={INLINE_LINK_CLASS} data-testid="wsim-open-weapon" onclick={() => openInWeapons(r.number)}>Open in Weapons</Button>
										</p>
										<h3 class={headingCls}>Simulated damage a round</h3>
										<div class="scroll-x">
										<table class="w-full border-collapse text-[13px]">
											<thead>
												<tr class="border-b">
													<th class="{th} text-left"></th>
													<th class={th}><HintTerm text="Mean of the simulated rounds">Avg</HintTerm></th>
													<th class={th}><HintTerm text="The averaged damage formula for the same attack">Formula</HintTerm></th>
													<th class={th}><HintTerm text="One round in ten deals this or less">Low</HintTerm></th>
													<th class={th}>Median</th>
													<th class={th}><HintTerm text="One round in ten deals this or more">High</HintTerm></th>
													<th class={th}>Max</th>
													<th class={th}><HintTerm text="Rounds that dealt nothing">None</HintTerm></th>
													{#if result.target.hp > 0}<th class={th}><HintTerm text="Mean rounds to bring the target down; ~ marks a fight too long to roll, estimated from the average">Kill</HintTerm></th>{/if}
												</tr>
											</thead>
											<tbody>
												{#each modesOf(r) as m (m.key)}
													{@const s = m.mode.sim}
													<tr class="border-b last:border-0 {m.key === (view === 'backstab' ? 'backstab' : bestRegular(r)?.key) ? 'font-medium' : ''}" data-testid="wsim-mode-{m.key}">
														<td class="px-2 py-1 text-left">{MODE_LABEL[m.key]}</td>
														<td class={td}>{s.mean.toFixed(1)}</td>
														<td class="{td} text-muted-foreground">{m.mode.expected}</td>
														<td class={td}>{s.p10}</td>
														<td class={td}>{s.median}</td>
														<td class={td}>{s.p90}</td>
														<td class={td}>{s.max}</td>
														<td class={td}>{s.zero_pct < 0.05 ? '-' : `${s.zero_pct.toFixed(s.zero_pct < 10 ? 1 : 0)}%`}</td>
														{#if result.target.hp > 0}<td class={td}>{killText(m.mode.kill) || '-'}</td>{/if}
													</tr>
													<tr class="border-b last:border-0">
														<td></td>
														<td colspan={result.target.hp > 0 ? 8 : 7} class="px-2 pb-1.5">
															<!-- Where a round lands: the band is the middle 80% of rounds, the mark the median. -->
															<div class="bg-muted relative h-2 rounded-sm" role="img" aria-label="{MODE_LABEL[m.key]}: most rounds deal {s.p10} to {s.p90}">
																<div class="bg-primary/40 absolute inset-y-0 rounded-sm" style:left={pct(s.p10, scale)} style:width={pct(Math.max(s.p90 - s.p10, scale / 200), scale)}></div>
																<div class="bg-primary absolute inset-y-0 w-0.5" style:left={pct(s.median, scale)}></div>
															</div>
															<div class="text-muted-foreground mt-0.5 text-xs">{m.mode.detail}</div>
														</td>
													</tr>
												{/each}
											</tbody>
										</table>
										</div>
										{#if r.backstab && view === 'regular'}
											<p class="text-muted-foreground mt-1 text-xs">Backstab is the opening round only; see the Backstab rounds view to rank by it.</p>
										{/if}
									</section>
								{/snippet}
							</DetailView>
						{:else}
							<div class="bg-card h-full rounded-md border"><EmptyState {...pickOne('weapon')} /></div>
						{/if}
					{/snippet}
				</SplitPane>
			{/if}
		</div>
	{/if}
</ToolFrame>

{#snippet backstabButton()}
	<Button
		variant={view === 'backstab' ? 'secondary' : 'ghost'}
		size="sm"
		aria-pressed={view === 'backstab'}
		disabled={result !== undefined && !result.can_backstab}
		data-testid="wsim-view-backstab"
		onclick={() => show('backstab')}
	>
		Backstab rounds
	</Button>
{/snippet}
