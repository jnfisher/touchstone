<script lang="ts">
	// MME's combat setup window (frmPopUpOptions): the attack on one page, the healing on the next
	// (NMR 1.83+), and the live numbers under the controls. Nothing is computed here; the server
	// previews the draft and says what Save stores.
	import { ErrorState, LoadingState } from '$lib/components/state';
	import type { CharacterStore } from '$lib/character.svelte';
	import {
		ATTACK_RADIOS,
		HEAL_RADIOS,
		MARTIAL_ARTS,
		boxInt,
		buildDraft,
		combatClient,
		formFromAttack,
		recoveryOnly,
		setBash,
		setSmash,
		stepRounds,
		type Choice,
		type CombatClient,
		type CombatForm,
		type CombatOptions,
		type CombatPreview
	} from '$lib/combat';
	import { combatPrefill } from '$lib/handoff.svelte';
	import { getSettingsStore } from '$lib/settings.svelte';
	import { labelCls } from '../calc/styles';
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import * as RadioGroup from '$lib/components/ui/radio-group';
	import { SimpleSelect } from '$lib/components/ui/select';

	let {
		store,
		onclose,
		client = combatClient,
		goto: gotoChoice
	}: {
		store: CharacterStore;
		onclose: () => void;
		client?: CombatClient;
		/** SetupChooseAttack's arguments: a backstab weapon or a spell to go to (the menus' "Set ..." items). */
		goto?: { backstab?: number; spell?: number };
	} = $props();

	const settings = getSettingsStore();
	let page = $state<'attack' | 'heal'>('attack');
	let opts = $state.raw<CombatOptions>();
	let form = $state<CombatForm>();
	let preview = $state.raw<CombatPreview>();
	let error = $state<string>();
	let saving = $state(false);

	const twoPages = $derived((opts?.nmr_ver ?? 0) >= 1.83);

	$effect(() => {
		let alive = true;
		void settings.load();
		const doc = $state.snapshot(store.doc);
		client
			.options(doc, recoveryOnly(doc, settings.current))
			.then((o) => {
				if (!alive) return;
				opts = o;
				form = formFromAttack(doc.attack, o, doc.global_filter && doc.level > 0 ? doc.level : undefined);
				goToChoice(o);
			})
			.catch((e: unknown) => (error = e instanceof Error ? e.message : String(e)));
		return () => (alive = false);
	});

	// SetupChooseAttack(nGotoBackstab, nGotoSpell)
	function goToChoice(o: CombatOptions) {
		if (!form || !gotoChoice) return;
		const { backstab, spell } = gotoChoice;
		if (spell) {
			if (o.heal_any.some((c) => c.number === spell) && !o.attack_any.some((c) => c.number === spell)) {
				form.healRadio = 3;
				form.healAny = spell;
				page = 'heal';
			} else if (o.attack_learned.some((c) => c.number === spell)) {
				form.radio = 2;
				form.learnedSpell = spell;
			} else if (o.attack_any.some((c) => c.number === spell)) {
				form.radio = 3;
				form.anySpell = spell;
			}
		}
		if (backstab && o.backstab_weapons.some((c) => c.number === backstab)) {
			form.backstabWeapon = backstab;
			form.backstab = true;
		}
	}

	// MME refreshes from a timer a moment after each change; this is that timer.
	let ticket = 0;
	$effect(() => {
		if (!form) return;
		const draft = buildDraft($state.snapshot(form));
		const doc = $state.snapshot(store.doc);
		const mine = ++ticket;
		const t = setTimeout(() => {
			client
				.preview(doc, draft, recoveryOnly(doc, settings.current))
				.then((p) => {
					if (mine !== ticket) return;
					if (!p.error_text) preview = p;
					error = p.error_text ?? undefined;
					// the dialog corrects the rounds box itself (a timed spell needs its duration)
					if (form && !p.error_text && form.healRadio >= 2 && p.heal.rounds !== form.healRounds && form.healRounds < p.heal.rounds) {
						form.healRounds = p.heal.rounds;
					}
				})
				.catch((e: unknown) => {
					if (mine === ticket) error = e instanceof Error ? e.message : String(e);
				});
		}, 120);
		return () => clearTimeout(t);
	});

	async function save() {
		if (!form) return;
		saving = true;
		try {
			const doc = $state.snapshot(store.doc);
			const p = await client.preview(doc, buildDraft($state.snapshot(form)), recoveryOnly(doc, settings.current));
			store.edit((d) => (d.attack = p.applied));
			onclose();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			saving = false;
		}
	}

	const group = 'flex flex-col gap-2 rounded-md border p-3';
	const opt = (list: Choice[]) => list.map((c) => ({ value: String(c.number), label: c.label }));
</script>

{#snippet picker(list: Choice[], value: number, onpick: (n: number) => void, disabled: boolean, id: string)}
	<SimpleSelect
		class="min-w-0"
		{disabled}
		options={[{ value: '0', label: 'Select...' }, ...opt(list)]}
		bind:value={() => String(value), (v) => onpick(Number(v))}
		data-testid={id}
		aria-label={id}
	/>
{/snippet}

<Dialog.Root open onOpenChange={(o) => !o && onclose()}>
	<!-- the choices are unsaved until Save: a click that misses the dialog does not throw them away -->
	<Dialog.Content
		class="bg-card text-card-foreground max-w-3xl overflow-hidden"
		data-testid="combat-dialog"
		aria-describedby={undefined}
		onInteractOutside={(e) => e.preventDefault()}
	>
		<header class="flex items-center gap-2 border-b p-3">
			<Dialog.Title class="mr-3">Combat setup</Dialog.Title>
			<Button variant={page === 'attack' ? 'secondary' : 'ghost'} aria-pressed={page === 'attack'} onclick={() => (page = 'attack')} data-testid="combat-tab-attack">Attack</Button>
			{#if twoPages}
				<Button variant={page === 'heal' ? 'secondary' : 'ghost'} aria-pressed={page === 'heal'} onclick={() => (page = 'heal')} data-testid="combat-tab-heal">Healing</Button>
			{/if}
		</header>

		{#if error}<ErrorState inline class="px-3 pt-2" {error} testid="combat-error" />{/if}

		{#if form && opts}
			<div class="min-h-0 flex-1 overflow-auto p-3">
				{#if page === 'attack'}
					<div class="flex flex-col gap-3" data-testid="combat-attack">
						<p class="text-muted-foreground text-xs">
							Weapon: <span data-testid="combat-weapon">{opts.current_weapon}</span>
						</p>
						<RadioGroup.Root class={group} aria-label="Attack" bind:value={() => String(form!.radio), (v) => (form!.radio = Number(v))}>
							{#each ATTACK_RADIOS as label, k (k)}
								<div class="flex flex-wrap items-center gap-2">
									<label class="flex w-36 items-center gap-2 text-sm">
										<RadioGroup.Item value={String(k)} data-testid="combat-radio-{k}" />
										{label}
									</label>
									{#if k === 1}
										<label class="flex items-center gap-1.5 text-sm"><Checkbox disabled={form.radio !== 1} checked={form.bash} onCheckedChange={(c) => setBash(form!, c)} data-testid="combat-bash" />Bash</label>
										<label class="flex items-center gap-1.5 text-sm"><Checkbox disabled={form.radio !== 1} checked={form.smash} onCheckedChange={(c) => setSmash(form!, c)} data-testid="combat-smash" />Smash</label>
									{:else if k === 2}
										<div class="min-w-0 flex-1">{@render picker(opts.attack_learned, form.learnedSpell, (n) => (form!.learnedSpell = n), form.radio !== 2, 'combat-learned-spell')}</div>
									{:else if k === 3}
										<div class="min-w-0 flex-1">{@render picker(opts.attack_any, form.anySpell, (n) => (form!.anySpell = n), form.radio !== 3, 'combat-any-spell')}</div>
										<label class="flex items-center gap-1 text-sm">
											<span class={labelCls}>Level</span>
											<Input numeric class="w-20" inputmode="numeric" disabled={form.radio !== 3} value={form.spellLvl} oninput={(e) => (form!.spellLvl = boxInt(e.currentTarget.value, 0, 9999))} data-testid="combat-spell-lvl" />
										</label>
									{:else if k === 4}
										<SimpleSelect
											class="w-40"
											disabled={form.radio !== 4}
											options={MARTIAL_ARTS.map((m, j) => ({ value: String(j), label: m }))}
											bind:value={() => String(form!.martialArt), (v) => (form!.martialArt = Number(v))}
											data-testid="combat-ma"
											aria-label="Martial art"
										/>
									{:else if k === 5}
										<label class="flex items-center gap-1 text-sm"><span class={labelCls}>Physical</span>
											<Input numeric class="w-24" inputmode="numeric" disabled={form.radio !== 5} value={form.manualP} oninput={(e) => (form!.manualP = boxInt(e.currentTarget.value, 0, 999999))} data-testid="combat-manual-p" />
										</label>
										<label class="flex items-center gap-1 text-sm"><span class={labelCls}>Magic</span>
											<Input numeric class="w-24" inputmode="numeric" disabled={form.radio !== 5} value={form.manualM} oninput={(e) => (form!.manualM = boxInt(e.currentTarget.value, 0, 99999))} data-testid="combat-manual-m" />
										</label>
									{/if}
								</div>
							{/each}
						</RadioGroup.Root>
						<div class={group}>
							<div class="flex flex-wrap items-center gap-2">
								<label class="flex w-36 items-center gap-1.5 text-sm">
									<Checkbox disabled={form.radio === 0} bind:checked={form.backstab} data-testid="combat-backstab" />
									Backstab first
								</label>
								<SimpleSelect
									class="min-w-0 flex-1"
									disabled={form.radio === 0 || !form.backstab}
									options={[{ value: '0', label: '[Equipped Weapon]' }, { value: '-1', label: '[No Weapon (Punch)]' }, ...opt(opts.backstab_weapons)]}
									bind:value={() => String(form!.backstabWeapon), (v) => (form!.backstabWeapon = Number(v))}
									data-testid="combat-bs-weapon"
									aria-label="Backstab weapon"
								/>
							</div>
							{#if twoPages}
								<label class="flex items-center gap-1.5 text-sm">
									<Checkbox disabled={form.radio !== 2 && form.radio !== 3} bind:checked={form.meditate} data-testid="combat-meditate" />
									Meditate for mana
								</label>
							{/if}
						</div>
					</div>
				{:else}
					<div class="flex flex-col gap-3" data-testid="combat-heal">
						{#if opts.recovery_only}<p class="text-muted-foreground text-sm" data-testid="combat-recovery-note">NOTE: Calculating recovery is disabled in settings.</p>{/if}
						<RadioGroup.Root class={group} aria-label="Healing" bind:value={() => String(form!.healRadio), (v) => (form!.healRadio = Number(v))}>
							{#each HEAL_RADIOS as label, k (k)}
								<div class="flex flex-wrap items-center gap-2">
									<label class="flex w-36 items-center gap-2 text-sm">
										<RadioGroup.Item value={String(k)} data-testid="combat-heal-radio-{k}" />
										{label}
									</label>
									{#if k === 2}
										<div class="min-w-0 flex-1">{@render picker(opts.heal_learned, form.healLearned, (n) => (form!.healLearned = n), form.healRadio !== 2, 'combat-heal-learned')}</div>
									{:else if k === 3}
										<div class="min-w-0 flex-1">{@render picker(opts.heal_any, form.healAny, (n) => (form!.healAny = n), form.healRadio !== 3, 'combat-heal-any')}</div>
										<label class="flex items-center gap-1 text-sm"><span class={labelCls}>Level</span>
											<Input numeric class="w-20" inputmode="numeric" disabled={form.healRadio !== 3} value={form.healLvl} oninput={(e) => (form!.healLvl = boxInt(e.currentTarget.value, 0, 9999))} data-testid="combat-heal-lvl" />
										</label>
									{:else if k === 4}
										<Input numeric class="w-28" inputmode="numeric" disabled={form.healRadio !== 4} value={form.healManual} oninput={(e) => (form!.healManual = boxInt(e.currentTarget.value, 0, 999999))} data-testid="combat-heal-manual" aria-label="Manual heal" />
									{/if}
								</div>
							{/each}
							<div class="flex items-center gap-2 text-sm">
								<span class={labelCls}>Rounds to cast over</span>
								<Button variant="outline" size="icon" disabled={form.healRadio < 2 || form.healRadio > 3} onclick={() => (form!.healRounds = stepRounds(form!.healRounds, -1))} aria-label="Fewer rounds">-</Button>
								<Input numeric class="w-16" inputmode="numeric" disabled={form.healRadio < 2 || form.healRadio > 3} value={form.healRounds} oninput={(e) => (form!.healRounds = boxInt(e.currentTarget.value, 1, 99))} data-testid="combat-heal-rounds" />
								<Button variant="outline" size="icon" disabled={form.healRadio < 2 || form.healRadio > 3} onclick={() => (form!.healRounds = stepRounds(form!.healRounds, 1))} aria-label="More rounds">+</Button>
							</div>
						</RadioGroup.Root>
					</div>
				{/if}
				<section class="mt-3 grid gap-3 rounded-md border p-3 sm:grid-cols-2" aria-label="Preview" data-testid="combat-preview">
					<div>
						<h3 class="text-muted-foreground mb-1 text-[11px] font-medium tracking-wide uppercase">Attack</h3>
						{#if preview}
							<p class="text-sm font-medium whitespace-pre-line tabular-nums" data-testid="combat-dmg">{preview.attack.caption}</p>
							{#if preview.attack.oom_caption}<p class="text-muted-foreground text-xs" data-testid="combat-attack-oom">{preview.attack.oom_caption}</p>{/if}
							{#if preview.attack.hit_chance !== null}<p class="text-muted-foreground text-xs">{preview.attack.hit_chance}% to hit, {preview.attack.swings} swings/rnd</p>{/if}
							{#if preview.attack.cast_chance !== null}<p class="text-muted-foreground text-xs">{preview.attack.cast_chance}% cast, {preview.attack.avg_cast} per cast, {preview.attack.mana_cost} mana</p>{/if}
							<p class="text-muted-foreground mt-1 text-xs" data-testid="combat-name">Button reads: {preview.attack_name}</p>
						{:else}<LoadingState shape="inline" verb="Calculating" label="the attack" testid="combat-calculating" />{/if}
					</div>
					<div>
						<h3 class="text-muted-foreground mb-1 text-[11px] font-medium tracking-wide uppercase">Healing</h3>
						{#if preview}
							<p class="text-sm font-medium tabular-nums" data-testid="combat-heal-value">{preview.heal.caption}</p>
							<p class="text-sm tabular-nums" data-testid="combat-heal-mana">{preview.heal.mana_caption}</p>
							{#if preview.heal.oom_caption}<p class="text-muted-foreground text-xs" data-testid="combat-heal-oom">{preview.heal.oom_caption}</p>{/if}
						{/if}
					</div>
				</section>
			</div>
		{:else if !error}
			<LoadingState shape="inline" label="the combat setup" class="p-3" testid="combat-loading" />
		{/if}

		<footer class="flex justify-end gap-2 border-t p-3">
			<Button variant="outline" onclick={onclose} data-testid="combat-cancel">Cancel</Button>
			<Button disabled={!form || saving} onclick={save} data-testid="combat-save">Save</Button>
		</footer>
	</Dialog.Content>
</Dialog.Root>
