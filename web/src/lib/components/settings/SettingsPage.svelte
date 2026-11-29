<script lang="ts">
	// MME's Settings window as a page. What a person changes often is on top and takes effect at once;
	// the exp/hr models, knobs and simulation rounds sit under "Advanced" with a Save of their own,
	// because their numbers are clamped and the page shows what will be stored before it is.
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';
	import { api } from '$lib/api';
	import { getCharacterStore } from '$lib/character.svelte';
	import { getSettingsStore } from '$lib/settings.svelte';
	import { getThemeStore } from '$lib/theme.svelte';
	import { getViewStore } from '$lib/view.svelte';
	import { defaultBlock, draftDirty, resetExpFields, toDraft, type Draft } from '$lib/settings';
	import AdvancedSettings from './AdvancedSettings.svelte';

	const settings = getSettingsStore();
	const character = getCharacterStore();
	const theme = getThemeStore();
	const view = getViewStore();

	/** A saved character is open, so "by character" has somewhere to write. */
	const characterName = $derived.by(() => {
		// storedName is a plain field of the store, so read what changes with it: a finished save (a new
		// or renamed character) and a replaced character
		void character.saveStatus;
		void character.replaceEpoch;
		return character.storedName;
	});

	/** The block the draft starts from: the character's own when "by character" is on and one is open. */
	function ownBlock() {
		return settings.current.exp_per_hour.by_character && characterName
			? (character.doc.exp_hr ?? defaultBlock())
			: undefined;
	}
	const savedDraft = $derived(toDraft(settings.current, ownBlock()));

	let draft = $state<Draft>(untrack(() => structuredClone(savedDraft)));
	let lastSaved = untrack(() => savedDraft);
	const dirty = $derived(draftDirty(draft, savedDraft));
	let saved = $state(false);
	let advancedOpen = $state(page.url.hash === '#advanced');
	// Under the Quicksilver rules only Model D applies; the server runs it whatever is ticked
	let quicksilver = $state(false);

	// What arrives from the server or the character refills the draft, unless it was edited meanwhile.
	$effect(() => {
		const next = savedDraft;
		untrack(() => {
			if (!draftDirty(draft, lastSaved)) draft = structuredClone(next);
			lastSaved = next;
		});
	});
	$effect(() => {
		if (dirty) saved = false;
	});
	// Unsaved edits keep the section open: its Save row is the only sign that something is not stored yet.
	$effect(() => {
		if (dirty && !advancedOpen) advancedOpen = true;
	});

	onMount(() => {
		let alive = true;
		void settings.reload();
		api
			.info()
			.then((i) => alive && (quicksilver = i.profile?.name === 'quicksilver'))
			.catch(() => {});
		return () => (alive = false);
	});

	function fill() {
		draft = structuredClone(savedDraft);
		lastSaved = savedDraft;
	}

	/** MME offers to reload the boxes from the character's or the global values when this flips. */
	function byCharacterChanged(on: boolean) {
		const s = settings.current;
		const block = on && characterName ? (character.doc.exp_hr ?? defaultBlock()) : s.exp_per_hour.global;
		// only the models and knobs are reloaded; the simulation rounds keep what was typed
		const next = toDraft(s, block);
		next.simRounds = draft.simRounds;
		next.byCharacter = on;
		draft = next;
	}

	function reset() {
		resetExpFields(draft);
	}

	async function save() {
		const r = await settings.save(draft, !!characterName);
		if (!r.ok) return;
		if (r.characterBlock) {
			const block = r.characterBlock;
			character.edit((d) => (d.exp_hr = block));
		}
		fill();
		saved = true;
	}

	const problem = $derived(
		settings.error
			? settings.loaded
				? settings.error
				: `Could not read the saved settings: ${settings.error}`
			: ''
	);

	const panel = 'bg-card flex flex-col gap-3 rounded-lg border p-4';
	const heading = 'text-sm font-medium';
	const sub = 'text-muted-foreground text-xs';
	const row = 'flex items-center justify-between gap-3 text-sm';
</script>

<div class="h-full overflow-y-auto">
	<div class="mx-auto flex max-w-3xl flex-col gap-4 pb-6" data-testid="settings-page">
		<h1 class="text-lg font-semibold">Settings</h1>
		<!-- Sticky: a save can fail while the top of a long page is scrolled away. No room is kept for it while
		     there is nothing to say. -->
		<p
			class="text-destructive bg-background sticky top-0 z-10 rounded-md py-1 text-xs empty:hidden"
			role="alert"
			data-testid="settings-problem"
		>{problem}</p>

		<section class={panel} data-testid="settings-appearance">
			<div>
				<h2 class={heading}>Appearance</h2>
				<p class={sub}>Saved in this browser.</p>
			</div>
			<div class={row}>
				<span>Theme</span>
				<div role="group" aria-label="Theme" class="flex gap-1">
					<Button
						size="sm"
						variant={theme.current === 'dark' ? 'default' : 'outline'}
						aria-pressed={theme.current === 'dark'}
						onclick={() => theme.set('dark')}
						data-testid="settings-theme-dark">Dark</Button
					>
					<Button
						size="sm"
						variant={theme.current === 'light' ? 'default' : 'outline'}
						aria-pressed={theme.current === 'light'}
						onclick={() => theme.set('light')}
						data-testid="settings-theme-light">Light</Button
					>
				</div>
			</div>
			<div class="{row} flex-wrap">
				<span>List density</span>
				<div role="group" aria-label="List density" class="flex flex-wrap items-center gap-x-1 gap-y-2">
					<Button
						size="sm"
						variant={view.options.density === 'compact' ? 'default' : 'outline'}
						aria-pressed={view.options.density === 'compact'}
						onclick={() => view.set({ density: 'compact' })}
						data-testid="settings-density-compact">Compact</Button
					>
					<span class="{sub} mr-2 whitespace-nowrap">28 px rows</span>
					<Button
						size="sm"
						variant={view.options.density === 'comfortable' ? 'default' : 'outline'}
						aria-pressed={view.options.density === 'comfortable'}
						onclick={() => view.set({ density: 'comfortable' })}
						data-testid="settings-density-comfortable">Comfortable</Button
					>
					<span class="{sub} whitespace-nowrap">36 px rows</span>
				</div>
			</div>
			<div class={row}>
				<label for="name-in-title">Show the character's name in the page title</label>
				<Switch
					id="name-in-title"
					bind:checked={() => view.options.name_in_title, (v) => view.set({ name_in_title: v })}
					data-testid="settings-name-in-title"
				/>
			</div>
		</section>

		<section class={panel} data-testid="settings-lists">
			<div>
				<h2 class={heading}>Lists and details</h2>
				<p class={sub}>Saved on the server, for every browser.</p>
			</div>
			<div class={row}>
				<label for="hide-numbers">Hide record numbers</label>
				<Switch
					id="hide-numbers"
					bind:checked={() => settings.current.hide_record_numbers, (v) => void settings.setToggle('hide_record_numbers', v)}
					disabled={settings.saving}
					data-testid="settings-hide-numbers"
				/>
			</div>
			<div class={row}>
				<label for="shops-first">Show shops first in an item's sources</label>
				<Switch
					id="shops-first"
					bind:checked={() => settings.current.shops_first, (v) => void settings.setToggle('shops_first', v)}
					disabled={settings.saving}
					data-testid="settings-shops-first"
				/>
			</div>
			<div class={row}>
				<label for="jump-compare">Open Compare after adding a record to it</label>
				<Switch
					id="jump-compare"
					bind:checked={() => settings.current.jump_to_compare, (v) => void settings.setToggle('jump_to_compare', v)}
					disabled={settings.saving}
					data-testid="settings-jump-compare"
				/>
			</div>
		</section>

		<section class={panel} data-testid="settings-general">
			<div>
				<h2 class={heading}>Characters</h2>
				<p class={sub}>Saved on the server, for every browser.</p>
			</div>
			<div class={row}>
				<label for="auto-load">Open the last character at start</label>
				<Switch
					id="auto-load"
					bind:checked={() => settings.current.auto_load_last_char, (v) => void settings.setToggle('auto_load_last_char', v)}
					disabled={settings.saving}
					data-testid="settings-auto-load"
				/>
			</div>
		</section>

		<section class={panel} data-testid="settings-advanced">
			<details bind:open={advancedOpen} class="flex flex-col gap-4">
				<summary class="cursor-pointer text-sm font-medium">Advanced: exp/hr models, knobs and simulation rounds</summary>
				<div class="mt-4 flex flex-col gap-4">
					<AdvancedSettings
						bind:draft
						{quicksilver}
						{characterName}
						onbycharacter={byCharacterChanged}
						onreset={reset}
					/>
					<div class="flex items-center gap-2 border-t pt-3" data-testid="settings-savebar">
						<Button size="sm" onclick={() => void save()} disabled={!dirty || settings.saving} data-testid="settings-save">Save</Button>
						<Button size="sm" variant="outline" onclick={fill} disabled={!dirty} data-testid="settings-cancel">Discard</Button>
						{#if saved && !dirty}<span class={sub} data-testid="settings-saved">Saved</span>{/if}
					</div>
				</div>
			</details>
		</section>
	</div>
</div>
