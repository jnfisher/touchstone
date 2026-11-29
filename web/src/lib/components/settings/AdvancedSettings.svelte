<script lang="ts">
	// The exp/hr models, the knobs and the simulation rounds: the part of MME's Settings window that
	// is saved as a set. Numbers are typed as text and checked live against MME's save rules.
	import { Button } from '$lib/components/ui/button';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Input } from '$lib/components/ui/input';
	import {
		filterNumberText,
		noModelTicked,
		predictKnob,
		predictSimRounds,
		QUICKSILVER_MODEL_NOTE,
		shownModels,
		type Draft,
		type KnobKey,
		type ModelKey
	} from '$lib/settings';
	import { KNOB_HELP, MODEL_HELP, MODEL_NOTES, CLUSTER_NOTE } from './help';

	let {
		draft = $bindable(),
		quicksilver,
		characterName,
		onbycharacter,
		onreset
	}: {
		draft: Draft;
		quicksilver: boolean;
		characterName: string | undefined;
		onbycharacter: (on: boolean) => void;
		onreset: () => void;
	} = $props();

	let help = $state<string>();
	// Under the Quicksilver rules only Model D applies; the server runs it whatever is ticked
	const shown = $derived(shownModels(quicksilver, draft.block));
	const knobNote = (k: KnobKey) => predictKnob(draft.knobs[k]).note;
	const roundsNote = $derived(predictSimRounds(draft.simRounds).note);

	const MODEL_KEYS: ModelKey[] = ['model_a', 'model_b', 'model_c', 'model_d'];
	const legend = 'text-muted-foreground mb-2 text-[11px] font-medium tracking-wide uppercase';
	const noteCls = 'text-muted-foreground text-xs';
</script>

<div class="grid gap-5 md:grid-cols-2">
	<section data-testid="settings-models">
		<h3 class={legend}>Exp/hr models</h3>
		<div class="flex flex-col gap-1.5">
			{#each MODEL_KEYS as key, i (key)}
				<div class="flex items-center gap-2">
					<Checkbox
						id="model-{key}"
						checked={shown[key]}
						disabled={quicksilver}
						onCheckedChange={(v) => {
							if (!quicksilver) draft.block[key] = v === true;
						}}
						data-testid="settings-{key}"
					/>
					<label for="model-{key}" class="flex-1 text-sm">{MODEL_HELP[i].title}</label>
					<Button
						variant="outline"
						size="icon-sm"
						aria-label="About {MODEL_HELP[i].title}"
						aria-expanded={help === key}
						onclick={() => (help = help === key ? undefined : key)}>?</Button
					>
				</div>
				{#if help === key}
					<p class="{noteCls} bg-muted rounded-md px-2 py-1.5">{MODEL_HELP[i].text}</p>
				{/if}
			{/each}
			<div class="mt-1 flex items-center gap-2">
				<Checkbox id="model-recovery-only" bind:checked={draft.block.recovery_only} data-testid="settings-recovery-only" />
				<label for="model-recovery-only" class="text-sm">No recovery</label>
			</div>
			<div class="flex items-center gap-2">
				<Checkbox id="model-show-all" bind:checked={draft.block.show_all} data-testid="settings-show-all" />
				<label for="model-show-all" class="text-sm">Show in detail</label>
			</div>
		</div>
		{#if quicksilver}
			<p class="{noteCls} bg-muted mt-2 rounded-md px-2 py-1.5" data-testid="settings-quicksilver-models">
				{QUICKSILVER_MODEL_NOTE}
			</p>
		{:else if noModelTicked(draft.block)}
			<p class="text-foreground mt-2 text-xs font-medium" data-testid="settings-none-ticked">
				No model ticked: Save turns on A, B and C, as MME does.
			</p>
		{/if}
		<ul class="{noteCls} mt-3 list-disc space-y-1 pl-4">
			{#each MODEL_NOTES as n (n)}<li>{n}</li>{/each}
		</ul>
	</section>

	<section data-testid="settings-knobs">
		<h3 class={legend}>Knobs (0.01 to 10, 1 is neutral)</h3>
		<div class="grid grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-2">
			{#each KNOB_HELP as k (k.key)}
				<div class="flex flex-col gap-1">
					<div class="flex items-center justify-between">
						<label for="knob-{k.key}" class="text-muted-foreground text-xs font-medium">{k.label}</label>
						<Button
							variant="outline"
							size="icon-sm"
							aria-label="About the {k.label} knob"
							aria-expanded={help === k.key}
							onclick={() => (help = help === k.key ? undefined : k.key)}>?</Button
						>
					</div>
					<Input
						id="knob-{k.key}"
						numeric
						inputmode="decimal"
						autocomplete="off"
						value={draft.knobs[k.key]}
						oninput={(e) => {
							const f = filterNumberText(e.currentTarget.value, true);
							draft.knobs[k.key] = f;
							e.currentTarget.value = f;
						}}
						data-testid="settings-{k.key}"
					/>
					{#if knobNote(k.key)}
						<span class="text-foreground text-xs font-medium" data-testid="settings-{k.key}-note">{knobNote(k.key)}</span>
					{/if}
				</div>
			{/each}
		</div>
		{#if help && KNOB_HELP.some((k) => k.key === help)}
			<p class="{noteCls} bg-muted mt-2 rounded-md px-2 py-1.5">
				{KNOB_HELP.find((k) => k.key === help)?.text}
				{#if help === 'knob_move'}{CLUSTER_NOTE}{/if}
			</p>
		{/if}
		<div class="mt-3 flex items-start gap-2">
			<!-- Not bound: the page rebuilds the draft with the new value, so nothing depends on which runs first. -->
			<Checkbox
				id="by-character"
				class="mt-0.5"
				checked={draft.byCharacter}
				onCheckedChange={(v) => onbycharacter(v === true)}
				data-testid="settings-by-character"
			/>
			<label for="by-character" class="text-sm">
				Keep models and knobs per character
				<span class="{noteCls} block" data-testid="settings-by-character-note">
					{#if !draft.byCharacter}Models and knobs are shared by every character.
					{:else if characterName}Saved with {characterName}; the shared values stay as they are.
					{:else}No saved character is open, so Save writes the shared values.{/if}
				</span>
			</label>
		</div>
		<Button variant="link" class="mt-1 h-auto px-0 text-xs" onclick={onreset} data-testid="settings-reset">
			Reset models and knobs to defaults
		</Button>
	</section>

	<section data-testid="settings-sim">
		<h3 class={legend}>Simulation</h3>
		<div class="flex flex-col gap-1">
			<label for="sim-rounds" class="text-muted-foreground text-xs font-medium">Monster sim rounds</label>
			<Input
				id="sim-rounds"
				numeric
				inputmode="numeric"
				autocomplete="off"
				value={draft.simRounds}
				oninput={(e) => {
					const f = filterNumberText(e.currentTarget.value, false);
					draft.simRounds = f;
					e.currentTarget.value = f;
				}}
				data-testid="settings-sim-rounds"
			/>
			<span class={noteCls}>100 to 10000, more is steadier but slower.</span>
			{#if roundsNote}<span class="text-foreground text-xs font-medium" data-testid="settings-sim-rounds-note">{roundsNote}</span>{/if}
		</div>
	</section>
</div>
