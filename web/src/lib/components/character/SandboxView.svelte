<script lang="ts">
	// The Sandbox: the character sheet as a what-if editor. The toolbar on top (the saved characters are the Characters list's), then the sheet. It edits its
	// own character; the header's active character decides whether the rest of the app reads it.
	import { Hint } from '$lib/components/ui/hint';
	import { confirmer } from '$lib/confirm.svelte';
	import { ErrorState } from '$lib/components/state';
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
		await openLastCharacter(store);
	}
	$effect(() => rememberLastCharacter(store.storedName));

	const options = getOptionsStore();
	// The options store's resets edit the active character, which is this sandbox only while no realm character
	// is active; with one active they would clear its copy and leave the sandbox as it is.
	const realmActive = $derived(active.choice.kind === 'realm');
	const RESET_BLOCKED = 'Make the sandbox the active character first';
	async function resetCharacter() {
		await options.resetAllCharacterFields();
	}
	const COMBAT_HINT = 'Choose the attack, backstab and healing';
	const COMBAT_BLOCKED = 'Pick a class and race first: the attacks depend on them';
	const combatReady = $derived(store.doc.class !== null && store.doc.race !== null);
	const combatLabel = $derived(`Combat${store.evaluated?.attack_name ? `: ${store.evaluated.attack_name}` : ''}`);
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
		<Button
			variant="outline"
			disabled={!store.storedName}
			onclick={async () => {
				const ok = await confirmer.ask({ title: `Delete ${store.storedName}?`, confirmLabel: 'Delete', destructive: true });
				if (ok) void store.remove();
			}}
			data-testid="char-delete">Delete</Button
		>
		<Button variant="outline" onclick={() => options.pasteCharacter()} data-testid="char-paste">Import from game text</Button>
		{#if combatReady}
			<Hint text={COMBAT_HINT}>
				{#snippet children(props)}
					<Button {...props} variant="outline" onclick={() => (combat = true)} data-testid="char-combat">{combatLabel}</Button>
				{/snippet}
			</Hint>
		{:else}
			<!-- as for the resets: the disabled button takes no pointer or focus, so the wrapper carries the reason -->
			<Hint text={COMBAT_BLOCKED}>
				{#snippet children(props)}
					<span {...props} class="inline-flex rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50" data-testid="char-combat-why">
						<Button variant="outline" disabled data-testid="char-combat">{combatLabel}</Button>
					</span>
				{/snippet}
			</Hint>
		{/if}
		{#if realmActive}
			<!-- a disabled Button takes no pointer events or focus, so the reason sits on a wrapper that takes both -->
			<Hint text={RESET_BLOCKED}>
				{#snippet children(props)}
					<span {...props} class="inline-flex gap-2 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">{@render resets()}</span>
				{/snippet}
			</Hint>
		{:else}
			<span class="inline-flex gap-2">{@render resets()}</span>
		{/if}
		<!-- a live region, so "Saving..." and what follows it are heard as well as seen -->
		<span role="status" aria-live="polite" class="text-muted-foreground ml-auto text-xs" data-testid="char-status">{statusText}</span>
	</div>

	{#if loadError}<ErrorState inline class="mb-2" error={loadError} />{/if}
	{#if store.saveError}<ErrorState inline class="mb-2" error={store.saveError} testid="char-save-error" />{/if}
	{#if store.evalError}<ErrorState inline class="mb-2" error={store.evalError} testid="char-eval-error" />{/if}

	<SandboxSheet {store} {classes} {races} {items} />
</div>

{#if combat}
	<CombatDialog {store} goto={combatGoto} onclose={() => ((combat = false), (combatGoto = undefined))} />
{/if}

{#snippet resets()}
	<Button variant="outline" disabled={realmActive} onclick={() => void options.clearLearnedSpells()} data-testid="char-clear-spells">Clear learned spells</Button>
	<Button variant="outline" disabled={realmActive} onclick={() => void resetCharacter()} data-testid="char-reset">Reset character</Button>
{/snippet}
