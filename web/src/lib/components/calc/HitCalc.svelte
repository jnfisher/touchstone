<script lang="ts">
	// frmHitCalc: the chance to hit and be dodged for a normal attack or a backstab, between the
	// current character, a monster, a remembered player or typed numbers.
	import { ErrorState, LoadingState } from '$lib/components/state';
	import { untrack } from 'svelte';
	import { api, type ClassRec } from '$lib/api';
	import { calcPrefill } from '$lib/handoff.svelte';
	import {
		applyHit,
		hitFromCharacter,
		calcClient,
		captionLines,
		HIT_BOXES,
		HIT_DEFAULTS,
		HIT_STRIKES,
		hitRequest,
		monsterChoices,
		weaponChoices,
		type HitAttacker,
		type HitDefender,
		type HitEvent,
		type HitForm,
		type HitResult,
		type HitStrike,
		type HitType,
		type MonsterChoice,
		type WeaponChoice
	} from '$lib/calc';
	import ToolFrame from './ToolFrame.svelte';
	import { useCurrentCharacter } from './current.svelte';
	import Field from './Field.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Input } from '$lib/components/ui/input';
	import { RadioGroup, RadioGroupItem } from '$lib/components/ui/radio-group';
	import { SimpleSelect } from '$lib/components/ui/select';
	import { headingCls, labelCls } from './styles';
	import WeaponPicker from './WeaponPicker.svelte';

	let form = $state<HitForm>(structuredClone(HIT_DEFAULTS));
	let result = $state.raw<HitResult>();
	let error = $state<string>();
	let monsters = $state.raw<MonsterChoice[]>([]);
	let bsWeapons = $state.raw<WeaponChoice[]>([]);
	let classes = $state.raw<ClassRec[]>([]);
	let loadError = $state<string>();

	// Every event goes through here: only the newest request's answer is used, and a box edit
	// never replaces an option click or character edit that is still waiting.
	let ticket = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let pending: HitEvent | undefined;

	function send(ev: HitEvent, delay = 0) {
		if (ev.event === 'calc' && pending && pending.event !== 'calc') ev = pending;
		pending = ev;
		const mine = ++ticket;
		clearTimeout(timer);
		timer = setTimeout(() => {
			pending = undefined;
			const sent = $state.snapshot(form) as HitForm;
			calcClient
				.hit(hitRequest(sent, ev))
				.then((r) => {
					if (mine !== ticket) return;
					form = applyHit($state.snapshot(form) as HitForm, r, ev);
					result = r;
					error = undefined;
				})
				.catch((e: unknown) => {
					if (mine === ticket) error = e instanceof Error ? e.message : String(e);
				});
		}, delay);
	}
	$effect(() => () => clearTimeout(timer));

	$effect(() => {
		let alive = true;
		Promise.all([api.table('monsters'), api.table('items'), api.table('classes')])
			.then(([m, items, c]) => {
				if (!alive) return;
				monsters = monsterChoices(m);
				bsWeapons = weaponChoices(items, { backstabOnly: true });
				classes = c.filter((x) => x.name !== '');
				// Form_Load: the first monster is selected, then the window is filled in.
				form.monster = monsters[0]?.number ?? null;
				// a monster menu's "Hit Calc vs Mob": the monster, as attacker or as defender
				const want = calcPrefill.take('hit');
				if (want?.monster && monsters.some((m) => m.number === want.monster)) {
					form.monster = want.monster;
					if (want.side === 'attacker') form.attacker = 'monster';
					else form.defender = 'monster';
				}
				if (!current.active) form.character.classNumber = classes[0]?.number ?? null;
				send({ event: 'refresh' });
			})
			.catch((e: unknown) => (loadError = e instanceof Error ? e.message : String(e)));
		return () => (alive = false);
	});

	// SetHitCalcVals reads the character from the main form: with the switch on its numbers fill the
	// section below and the window refreshes, as it does when the character changes in MME.
	const current = useCurrentCharacter();
	const locked = $derived(current.active);
	let appliedKey = '';
	$effect(() => {
		const c = current.active ? current.character : undefined;
		if (!c) {
			appliedKey = '';
			return;
		}
		const key = JSON.stringify(c);
		if (key === appliedKey) return;
		appliedKey = key;
		untrack(() => {
			form.character = hitFromCharacter(c, $state.snapshot(form.character) as HitForm['character']);
			if (form.enabled !== null) send({ event: 'refresh' });
		});
	});

	const box = (ev: HitEvent) => () => send(ev, 120);
	const typed = box({ event: 'calc' });
	const charEdited = box({ event: 'refresh' });

	function setType(t: HitType) {
		form.calcType = t;
		// optHitCalcType_Click: a backstab has no monster attacker.
		if (t === 'backstab' && form.attacker === 'monster') form.attacker = 'manual';
		send({ event: 'refresh' });
	}
	function setAttacker(a: HitAttacker) {
		form.attacker = a;
		send({ event: 'refresh' });
	}
	function setDefender(d: HitDefender) {
		form.defender = d;
		send({ event: 'refresh' });
	}

	const en = $derived(form.enabled);
	const monsterOff = $derived(en !== null && !en.monster_list);
	const attackerOptions: { value: HitAttacker; label: string }[] = [
		{ value: 'character', label: 'Current character' },
		{ value: 'monster', label: 'Monster' },
		{ value: 'manual', label: 'Manual' }
	];
	const defenderOptions: { value: HitDefender; label: string }[] = [
		{ value: 'character', label: 'vs character' },
		{ value: 'monster', label: 'vs Mob' },
		{ value: 'player', label: 'vs Player' },
		{ value: 'manual', label: 'Manual' }
	];
	const typeOptions: { value: HitType; label: string }[] = [
		{ value: 'normal', label: 'Normal' },
		{ value: 'backstab', label: 'Backstab' }
	];

	/** Whether a box takes part in the calculation, as SetHitCalcVals enables them. */
	function boxEnabled(i: number): boolean {
		if (en === null) return true;
		if (i === 3) return en.prot_evil;
		if (i === 5) return en.percep;
		return true;
	}
	function boxLabel(i: number, base: string): string {
		return i === 5 && result?.bs_label ? result.bs_label : base;
	}

	const tile = 'bg-background rounded-md border p-3';
	const tileLabel = 'text-muted-foreground text-[11px] font-medium uppercase tracking-wide';
	const classOptions = $derived(classes.map((c) => ({ value: String(c.number), label: c.name })));
	const strikeOptions = HIT_STRIKES.map((s) => ({ value: s.value, label: s.label }));
</script>

{#snippet radios<T extends string>(
	name: string,
	label: string,
	options: { value: T; label: string }[],
	current: T,
	pick: (v: T) => void,
	disabled: (v: T) => boolean = () => false
)}
	<RadioGroup value={current} onValueChange={(v) => pick(v as T)} aria-label={label} class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
		{#each options as o (o.value)}
			<label class="flex items-center gap-1.5 {disabled(o.value) ? 'text-muted-foreground' : ''}">
				<RadioGroupItem value={o.value} disabled={disabled(o.value)} data-testid="hit-{name}-{o.value}" />
				<span class={current === o.value ? 'font-semibold' : ''}>{o.label}</span>
			</label>
		{/each}
	</RadioGroup>
{/snippet}

<ToolFrame slug="hit" testid="calc-hit" {current} toggle>
	{#snippet inputs()}
		<div class="flex flex-col gap-4">
			<WeaponPicker
				choices={monsters}
				bind:value={form.monster}
				label="Monster"
				noun="monster"
				testid="hit-monster"
				onchoose={() => send({ event: 'monster' })}
			/>
			<fieldset class="flex flex-col gap-1.5">
				<legend class={labelCls}>Calculate</legend>
				{@render radios('type', 'Calculate', typeOptions, form.calcType, setType)}
			</fieldset>
			<fieldset class="flex flex-col gap-1.5">
				<legend class={labelCls}>Attacker</legend>
				{@render radios(
					'attacker',
					'Attacker',
					attackerOptions,
					form.attacker,
					setAttacker,
					(v) => v === 'monster' && form.calcType === 'backstab'
				)}
			</fieldset>
			<fieldset class="flex flex-col gap-1.5">
				<legend class={labelCls}>Defender</legend>
				{@render radios('defender', 'Defender', defenderOptions, form.defender, setDefender)}
			</fieldset>

			<div class="flex flex-col gap-2">
				{#each HIT_BOXES as b (b.index)}
					<!-- a disabled box says so through its controls and aria-disabled; dimming the caption with opacity would
					     take it under 4.5:1 -->
					<div class="flex flex-col gap-1" role="group" aria-labelledby="hit-box-{b.index}-caption" aria-disabled={!boxEnabled(b.index)}>
						<span id="hit-box-{b.index}-caption" class={labelCls}>{boxLabel(b.index, b.label)}</span>
						<div class="flex items-center gap-1">
							<Button
								variant="outline"
								size="icon-sm"
								aria-label="Decrease {b.label}"
								disabled={!boxEnabled(b.index)}
								onclick={() => send({ event: 'modify', index: b.index * 2 })}
								data-testid="hit-box-{b.index}-minus">-</Button
							>
							<Input
								type="text"
								numeric
								inputmode="decimal"
								autocomplete="off"
								bind:value={form.text[b.index]}
								aria-label={boxLabel(b.index, b.label)}
								oninput={typed}
								disabled={!boxEnabled(b.index)}
								data-testid="hit-box-{b.index}"
							/>
							<Button
								variant="outline"
								size="icon-sm"
								aria-label="Increase {b.label}"
								disabled={!boxEnabled(b.index)}
								onclick={() => send({ event: 'modify', index: b.index * 2 + 1 })}
								data-testid="hit-box-{b.index}-plus">+</Button
							>
						</div>
					</div>
				{/each}
			</div>
			<div class="flex gap-5 text-sm">
				<label class="flex items-center gap-1.5 {en && !en.shadow ? 'text-muted-foreground' : ''}">
					<Checkbox
						checked={form.shadow}
						onCheckedChange={(v) => ((form.shadow = v), typed())}
						disabled={en !== null && !en.shadow}
						data-testid="hit-shadow"
					/>
					Shadow
				</label>
				<label class="flex items-center gap-1.5 {en && !en.see_hidden ? 'text-muted-foreground' : ''}">
					<Checkbox
						checked={form.seeHidden}
						onCheckedChange={(v) => ((form.seeHidden = v), typed())}
						disabled={en !== null && !en.see_hidden}
						data-testid="hit-see-hidden"
					/>
					See Hidden
				</label>
			</div>

			<details open class="border-t pt-3" data-testid="hit-character">
				<summary class="{labelCls} cursor-pointer">Current character</summary>
				<div class="mt-3 flex flex-col gap-3">
					<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
						<Field label="Accuracy" bind:value={form.character.accuracy} oninput={charEdited} disabled={locked} testid="hit-char-accuracy" />
						<Field label="AC" bind:value={form.character.ac} oninput={charEdited} disabled={locked} testid="hit-char-ac" />
						<Field label="Dodge" bind:value={form.character.dodge} oninput={charEdited} disabled={locked} testid="hit-char-dodge" />
						<Field label="Prot. Evil" bind:value={form.character.protEvil} oninput={charEdited} disabled={locked} testid="hit-char-prot-evil" />
						<Field label="Stealth" bind:value={form.character.stealth} oninput={charEdited} disabled={locked} testid="hit-char-stealth" />
						<Field label="Backstab accuracy" bind:value={form.character.bsAccuracy} oninput={charEdited} disabled={locked} testid="hit-char-bs-accuracy" />
						<Field label="Agility" bind:value={form.character.agility} oninput={charEdited} disabled={locked} testid="hit-char-agility" />
						<Field label="Shadow AC" bind:value={form.character.shadowAc} oninput={charEdited} disabled={locked} testid="hit-char-shadow-ac" hint="The AC a shadow form adds; taken off the character's AC" />
					</div>
					<label class="flex flex-col gap-1">
						<span class={labelCls}>Class</span>
						<SimpleSelect
							data-testid="hit-char-class"
							options={classOptions}
							bind:value={() => (form.character.classNumber === null ? '' : String(form.character.classNumber)), (v) => (form.character.classNumber = v === '' ? null : Number(v))}
							onValueChange={charEdited}
							disabled={locked}
						/>
					</label>
					<div class="grid grid-cols-[1fr_5rem] gap-3">
						<label class="flex flex-col gap-1">
							<span class={labelCls}>Attack</span>
							<SimpleSelect
								data-testid="hit-char-strike"
								options={strikeOptions}
								bind:value={() => form.character.strike, (v) => (form.character.strike = v as HitStrike)}
								onValueChange={charEdited}
								disabled={locked}
							/>
						</label>
						<Field label="Accuracy adjustment" bind:value={form.character.accyAdj} oninput={charEdited} disabled={locked} testid="hit-char-accy-adj" />
					</div>
					<WeaponPicker
						choices={bsWeapons}
						bind:value={form.character.bsWeapon}
						label="Backstab weapon"
						testid="hit-bs-weapon"
						clearable
						disabled={locked}
						onchoose={charEdited}
					/>
				</div>
			</details>
			{#if loadError}<ErrorState inline error={loadError} />{/if}
		</div>
	{/snippet}
	{#snippet results()}
		<h3 class={headingCls}>Chance to hit</h3>
		{#if error}
			<ErrorState inline {error} />
		{:else if result}
			{#if result.errors.length}
				<ErrorState inline class="mb-3" testid="hit-errors" error={result.errors.map((e) => `${e.text} in ${e.source}`).join('; ')} />
			{/if}
			{#if result.hit !== null}
				<div class="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="hit-stats">
					<div class={tile}>
						<div class={tileLabel}>Hit</div>
						<div class="text-2xl font-semibold font-mono tabular-nums" data-testid="hit-pct">{result.hit}%</div>
					</div>
					<div class={tile}>
						<div class={tileLabel}>Dodge</div>
						<div class="text-2xl font-semibold font-mono tabular-nums" data-testid="hit-dodge">{result.dodge}%</div>
					</div>
					<div class={tile}>
						<div class={tileLabel}>Overall Hit</div>
						<div class="text-2xl font-semibold font-mono tabular-nums" data-testid="hit-overall">{result.overall_hit}%</div>
					</div>
				</div>
			{/if}
			<div class="mt-5 grid gap-5 sm:grid-cols-2">
				<div class="text-muted-foreground text-sm" data-testid="hit-left">
					{#each captionLines(result.sub_left) as line, i (i)}<div>{line}</div>{/each}
				</div>
				<div class="text-sm font-mono tabular-nums {result.sub_right_bold ? 'font-semibold' : ''}" data-testid="hit-right">
					{#each captionLines(result.sub_right) as line, i (i)}<div class={line.endsWith(':') ? 'text-muted-foreground' : ''}>{line}</div>{/each}
				</div>
			</div>
			<p class="text-muted-foreground mt-6 max-w-prose text-xs">
				Picking the current character, a monster or a player fills the boxes in; Manual leaves them for
				you. A starred minimum means the defender's class changes it. The
				character's numbers come from the Character tab while "Use current character" is on, and are typed in otherwise. Vile ward and
				the evilness list are GreaterMUD-only and not shown.
			</p>
		{:else}
			<LoadingState shape="inline" verb="Calculating" label="the hit chances" testid="hit-loading" />
		{/if}
	{/snippet}
</ToolFrame>
