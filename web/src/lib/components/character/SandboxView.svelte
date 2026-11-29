<script lang="ts">
	// The Sandbox: MME's Char tab as a what-if editor. The saved-character bar on top, then the sheet. It edits its
	// own character; the header's active character decides whether the rest of the app reads it.
	import { api, type ClassRec, type Item, type Race } from '$lib/api';
	import { getSandboxStore, getActiveCharacter, openLastCharacter, rememberLastCharacter } from '$lib/character.svelte';
	import { Button } from '$lib/components/ui/button';
	import { getOptionsStore } from '$lib/options.svelte';
	import CombatDialog from './CombatDialog.svelte';
	import { combatPrefill } from '$lib/handoff.svelte';
	import SandboxSheet from './SandboxSheet.svelte';

	const store = getSandboxStore();
	const active = getActiveCharacter();
	let classes = $state.raw<ClassRec[]>([]);
	let races = $state.raw<Race[]>([]);
	let items = $state.raw<Item[]>([]);
	let loadError = $state<string>();
	let picked = $state(store.storedName ?? '');

	$effect(() => {
		let alive = true;
		Promise.all([api.table('classes'), api.table('races'), api.table('items')])
			.then(([c, r, i]) => {
				if (!alive) return;
				classes = c.filter((x) => x.name !== '');
				races = r.filter((x) => x.name !== '');
				items = i;
			})
			.catch((e: unknown) => (loadError = e instanceof Error ? e.message : String(e)));
		void openLast();
		// Unsent edits are written when the tab closes.
		return () => {
			alive = false;
			void store.flush();
		};
	});

	async function openLast() {
		const name = await openLastCharacter(store);
		if (name) picked = name;
	}
	$effect(() => rememberLastCharacter(store.storedName));

	const options = getOptionsStore();
	// The options store's resets edit the active character, which is this sandbox only while no realm character
	// is active; with one active they would clear its copy and leave the sandbox as it is.
	const realmActive = $derived(active.choice.kind === 'realm');
	const RESET_BLOCKED = 'Make the sandbox the active character first';
	// a reset leaves a blank, unsaved character as New does; the picker must stop naming the one that was open,
	// or picking that name again would not fire a change and could not load it
	async function resetCharacter() {
		if (await options.resetAllCharacterFields()) picked = '';
	}
	let combat = $state(false);
	let combatGoto = $state<{ backstab?: number; spell?: number }>();
	// a menu's "Set Combat Backstab Weapon" / "Set as Combat Attack/Heal Spell" opens the setup on that choice
	$effect(() => {
		if (combatPrefill.pending && store.doc.class !== null && store.doc.race !== null) {
			combatGoto = combatPrefill.take();
			combat = true;
		}
	});

	const statusText = $derived(
		store.nameProblem && store.doc.name !== ''
			? `Not saved: ${store.nameProblem}`
			: store.doc.name === ''
				? 'Name the character to save it'
				: { idle: 'Saved characters autosave', saving: 'Saving...', saved: 'Saved', error: 'Save failed' }[store.saveStatus]
	);
</script>

<div data-testid="sandbox-view">
	<div class="mb-3 flex flex-wrap items-center gap-2">
		<select
			bind:value={picked}
			onchange={() => {
				if (picked) void store.load(picked);
			}}
			aria-label="Saved characters"
			data-testid="char-picker"
			class="bg-background border-input h-8 rounded-md border px-2 text-sm"
		>
			<option value="">Saved characters ({store.saved.length})</option>
			{#each store.saved as s (s.name)}<option value={s.name}>{s.name} (L{s.level})</option>{/each}
		</select>
		<button
			type="button"
			class="bg-secondary text-secondary-foreground h-8 rounded-md px-3 text-sm"
			onclick={() => {
				picked = '';
				store.startNew();
			}}
			data-testid="char-new">New</button
		>
		<button
			type="button"
			class="border-input h-8 rounded-md border px-3 text-sm disabled:opacity-50"
			disabled={!store.storedName}
			onclick={() => {
				if (confirm(`Delete ${store.storedName}?`)) {
					picked = '';
					void store.remove();
				}
			}}
			data-testid="char-delete">Delete</button
		>
		<button
			type="button"
			class="border-input h-8 rounded-md border px-3 text-sm"
			onclick={() => options.pasteCharacter()}
			data-testid="char-paste">Import from game text</button
		>
		<button
			type="button"
			class="border-input h-8 rounded-md border px-3 text-sm disabled:opacity-50"
			disabled={store.doc.class === null || store.doc.race === null}
			title="Choose the attack, backstab and healing"
			onclick={() => (combat = true)}
			data-testid="char-combat"
			>Combat{store.evaluated?.attack_name ? `: ${store.evaluated.attack_name}` : ''}</button
		>
		<!-- a disabled Button takes no pointer events, so the reason is the wrapper's title -->
		<span class="inline-flex gap-2" title={realmActive ? RESET_BLOCKED : undefined}>
			<Button variant="outline" disabled={realmActive} onclick={() => void options.clearLearnedSpells()} data-testid="char-clear-spells"
				>Clear learned spells</Button
			>
			<Button variant="outline" disabled={realmActive} onclick={() => void resetCharacter()} data-testid="char-reset">Reset character</Button>
		</span>
		<span class="text-muted-foreground ml-auto text-xs" data-testid="char-status">{statusText}</span>
	</div>

	{#if loadError}<p class="text-destructive mb-2 text-sm">{loadError}</p>{/if}
	{#if store.saveError}<p class="text-destructive mb-2 text-sm" data-testid="char-save-error">{store.saveError}</p>{/if}
	{#if store.evalError}<p class="text-destructive mb-2 text-sm" data-testid="char-eval-error">{store.evalError}</p>{/if}

	<SandboxSheet {store} {classes} {races} {items} />
</div>

{#if combat}
	<CombatDialog {store} goto={combatGoto} onclose={() => ((combat = false), (combatGoto = undefined))} />
{/if}
