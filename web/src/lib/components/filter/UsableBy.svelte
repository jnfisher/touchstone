<script lang="ts">
	import { onMount } from 'svelte';
	import { api, type ClassRec, type Race } from '$lib/api';
	import { ALIGNMENTS, boxNumber } from '$lib/character';
	import { getCharacterStore } from '$lib/character.svelte';
	import { characterReady, isFiltering, levelBoxText, levelFromBox, usableByLabel } from '$lib/globalfilter';
	import { getGlobalFilterStore } from '$lib/globalfilter.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Chip } from '$lib/components/ui/chip';
	import { Input } from '$lib/components/ui/input';
	import * as Popover from '$lib/components/ui/popover';
	import { SimpleSelect } from '$lib/components/ui/select';
	import { Switch } from '$lib/components/ui/switch';

	let {
		ahead,
		onahead
	}: {
		/** Levels ahead; it belongs to the list's address, not to the stored filter. */
		ahead: number;
		onahead: (n: number) => void;
	} = $props();

	// MME's global filter frame, kept per browser: the Monsters, Items and Shops lists and every detail pane
	// read the same stored filter, and this popover is where it is changed.
	const bar = getGlobalFilterStore();
	const character = getCharacterStore();
	let classes = $state.raw<ClassRec[]>([]);
	let races = $state.raw<Race[]>([]);
	onMount(async () => {
		try {
			[classes, races] = await Promise.all([api.table('classes'), api.table('races')]);
		} catch {
			// the selects keep only "Any"; the lists report the missing data themselves
		}
	});

	const f = $derived(bar.filter);
	const doc = $derived(character.doc);
	const ready = $derived(characterReady(doc));
	const mirroring = $derived(f.use_character && ready);
	const shown = $derived(
		mirroring
			? { class: doc.class ?? 0, race: doc.race ?? 0, level: doc.level, alignment: doc.alignment }
			: { class: f.class, race: f.race, level: f.level, alignment: f.alignment }
	);
	const className = $derived(classes.find((c) => c.number === f.class)?.name);
	const label = $derived(usableByLabel(f, doc, ahead, className));

	const classOptions = $derived([
		{ value: '0', label: 'Any class' },
		...classes.map((c) => ({ value: String(c.number), label: c.name }))
	]);
	const raceOptions = $derived([
		{ value: '0', label: 'Any race' },
		...races.map((r) => ({ value: String(r.number), label: r.name }))
	]);
	const alignmentOptions = ALIGNMENTS.map((a) => ({ value: String(a.value), label: a.label }));

	// The three number boxes put the stored number back when they are left (or on Enter), as the "+ Filter"
	// fields do: text that changed nothing, "5." over a 5 or a 0 for none, would otherwise stay on show.
	const levelText = $derived(levelBoxText(shown.level));
	const minLevelText = $derived(f.min_item_level === 0 ? '' : String(f.min_item_level));
	const aheadText = $derived(ahead > 0 ? String(ahead) : '');

	function typedAhead(text: string) {
		const n = Math.trunc(Number(text.trim() || '0'));
		onahead(Number.isFinite(n) ? Math.min(999, Math.max(0, n)) : 0);
	}
</script>

<Popover.Root>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Chip {...props} data-testid="usable-by" pressed={isFiltering(f, doc)}>{label}</Chip>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content data-testid="usable-popover" align="start" class="w-80">
		<div class="grid gap-2">
			<label class="grid gap-1 text-sm">
				<span class="flex items-center justify-between gap-3">
					Use the active character
					<Switch
						data-testid="gf-use-character"
						checked={mirroring}
						disabled={!ready}
						onCheckedChange={(checked) => bar.set({ use_character: checked })}
					/>
				</span>
				{#if !ready}
					<span class="text-xs text-muted-foreground">Pick a class and race on the character first</span>
				{/if}
			</label>
			<label class="grid gap-1 text-sm">
				<span>Class</span>
				<SimpleSelect
					data-testid="gf-class"
					options={classOptions}
					value={String(shown.class)}
					disabled={mirroring}
					onValueChange={(v) => bar.set({ class: Number(v) })}
				/>
			</label>
			<label class="grid gap-1 text-sm">
				<span>Race</span>
				<SimpleSelect
					data-testid="gf-race"
					options={raceOptions}
					value={String(shown.race)}
					disabled={mirroring}
					onValueChange={(v) => bar.set({ race: Number(v) })}
				/>
			</label>
			<label class="grid gap-1 text-sm">
				<span>Level</span>
				<Input
					numeric
					inputmode="numeric"
					data-testid="gf-level"
					placeholder="any"
					maxlength={3}
					value={levelText}
					disabled={mirroring}
					oninput={(e) => bar.set({ level: levelFromBox(e.currentTarget.value) })}
					onchange={(e) => (e.currentTarget.value = levelText)}
				/>
			</label>
			<label class="grid gap-1 text-sm">
				<span>Alignment</span>
				<SimpleSelect
					data-testid="gf-alignment"
					options={alignmentOptions}
					value={String(shown.alignment)}
					disabled={mirroring}
					onValueChange={(v) => bar.set({ alignment: Number(v) })}
				/>
			</label>
			<label class="grid gap-1 text-sm">
				<span>Item level at least</span>
				<Input
					numeric
					inputmode="numeric"
					data-testid="gf-min-level"
					placeholder="any"
					maxlength={3}
					value={minLevelText}
					oninput={(e) => bar.set({ min_item_level: boxNumber(e.currentTarget.value) })}
					onchange={(e) => (e.currentTarget.value = minLevelText)}
				/>
			</label>
			<div class="grid gap-1 text-sm">
				<label for="usable-ahead">Levels ahead</label>
				<div class="flex items-center gap-2">
					<Input
						id="usable-ahead"
						numeric
						inputmode="numeric"
						data-testid="usable-ahead"
						placeholder="none"
						class="w-20"
						maxlength={3}
						value={aheadText}
						disabled={!mirroring}
						oninput={(e) => typedAhead(e.currentTarget.value)}
						onchange={(e) => (e.currentTarget.value = aheadText)}
					/>
					<Button
						variant="outline"
						size="sm"
						data-testid="usable-ahead-5"
						disabled={!mirroring}
						onclick={() => onahead(5)}>+5</Button
					>
					<Button
						variant="outline"
						size="sm"
						data-testid="usable-ahead-10"
						disabled={!mirroring}
						onclick={() => onahead(10)}>+10</Button
					>
				</div>
				<span class="text-xs text-muted-foreground"
					>Also list what unlocks in the next levels. Numbers are still worked out for the character as it is.</span
				>
			</div>
			<div>
				<Button
					variant="ghost"
					size="sm"
					data-testid="gf-reset"
					onclick={() => {
						bar.reset();
						onahead(0);
					}}>Reset</Button
				>
			</div>
		</div>
	</Popover.Content>
</Popover.Root>
