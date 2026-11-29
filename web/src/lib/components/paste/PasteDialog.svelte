<script lang="ts">
	// MME's Paste Character window (frmPasteChar): paste the game's stat / inventory / spells output,
	// see what it would change and every box MME would show, then Apply.
	import { ErrorState, LoadingState } from '$lib/components/state';
	import { api, type ClassRec, type Item, type Race } from '$lib/api';
	import type { CharacterStore } from '$lib/character.svelte';
	import {
		characterChanges,
		pasteClient,
		pasteIntoBox,
		runCharacterPaste,
		VB_YES,
		type Answer,
		type CharacterPasteResponse,
		type Change,
		type PasteClient,
		type Prompt
	} from '$lib/paste';
	import QuestionDialog from './QuestionDialog.svelte';

	let {
		store,
		onclose,
		client = pasteClient
	}: {
		store: CharacterStore;
		onclose: () => void;
		client?: PasteClient;
	} = $props();

	let charText = $state('');
	let unequipMissing = $state(false);
	let busy = $state(false);
	let error = $state<string>();
	let note = $state<string>();

	let names = $state({ classes: new Map<number, string>(), races: new Map<number, string>(), items: new Map<number, string>() });
	$effect(() => {
		let alive = true;
		Promise.all([api.table('classes'), api.table('races'), api.table('items')])
			.then(([c, r, i]: [ClassRec[], Race[], Item[]]) => {
				if (!alive) return;
				names = {
					classes: new Map(c.map((x) => [x.number, x.name])),
					races: new Map(r.map((x) => [x.number, x.name])),
					items: new Map(i.map((x) => [x.number, x.name]))
				};
			})
			.catch(() => undefined);
		return () => (alive = false);
	});

	// ---- questions ----
	let question = $state<{ prompt: Prompt; title: string; resolve: (a: Answer | undefined) => void }>();
	function ask(prompt: Prompt, title = 'Paste'): Promise<Answer | undefined> {
		return new Promise((resolve) => {
			question = {
				prompt,
				title,
				resolve: (a) => {
					question = undefined;
					resolve(a);
				}
			};
		});
	}
	function close() {
		question?.resolve(undefined);
		onclose();
	}

	async function guarded(fn: () => Promise<void>) {
		busy = true;
		error = undefined;
		note = undefined;
		try {
			await fn();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	async function clipboard(): Promise<string | undefined> {
		try {
			const t = await navigator.clipboard.readText();
			if (t !== '') return t;
			note = 'The clipboard is empty.';
		} catch {
			error = 'The browser did not allow reading the clipboard. Paste into the box with Ctrl+V.';
		}
		return undefined;
	}

	// ---- character ----
	let result = $state.raw<CharacterPasteResponse>();
	let changes = $state.raw<Change[]>([]);
	let previewedText = '';
	const stale = $derived(result !== undefined && previewedText !== charText);

	async function fromClipboard() {
		const clip = await clipboard();
		if (clip === undefined) return;
		let clearFirst = true;
		if (charText.trim() !== '') {
			const a = await ask(
				{ kind: 'yes_no', text: 'Clear paste area first?', default: VB_YES, answer: null },
				'Clear?'
			);
			if (a === undefined) return;
			clearFirst = a === VB_YES;
		}
		charText = pasteIntoBox(charText, clip, clearFirst);
		await preview();
	}

	function preview() {
		return guarded(async () => {
			result = undefined;
			const before = $state.snapshot(store.doc);
			const res = await runCharacterPaste(
				client,
				{
					character: before,
					text: charText,
					char_loaded: before.name !== '' && store.storedName !== undefined,
					unequip_missing: unequipMissing
				},
				(p) => ask(p)
			);
			if (!res) return;
			previewedText = charText;
			result = res;
			changes = characterChanges(before, res.character, names);
		});
	}

	async function apply() {
		if (!result) return;
		const r = result;
		await store.applyPasted(r.character);
		onclose();
	}

	const btn = 'border-input h-8 rounded-md border px-3 text-sm disabled:opacity-50';
	const primary = 'bg-primary text-primary-foreground h-8 rounded-md px-3 text-sm disabled:opacity-50';
	const area =
		'bg-background border-input min-h-0 w-full flex-1 resize-none rounded-md border p-2 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50';
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && !question && close()} />

<div class="bg-background/80 fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
	<div
		class="bg-card text-card-foreground relative flex h-[min(52rem,100%)] w-full max-w-6xl flex-col overflow-hidden rounded-lg border shadow-xl"
		role="dialog"
		aria-modal="true"
		aria-label="Import from game text"
		data-testid="paste-dialog"
	>
		<header class="flex items-center gap-2 border-b p-3">
			<h2 class="mr-3 text-base font-semibold">Import from game text</h2>
			<button type="button" class="{btn} ml-auto" onclick={close} data-testid="paste-close">Close</button>
		</header>

		{#if error}<ErrorState inline class="px-3 pt-2" {error} testid="paste-error" />{/if}
		{#if note}<p class="text-muted-foreground px-3 pt-2 text-sm" data-testid="paste-note">{note}</p>{/if}

		<div class="grid min-h-0 flex-1 gap-3 p-3 md:grid-cols-2">
			<section class="flex min-h-0 flex-col gap-2" aria-label="Pasted text">
				<p class="text-muted-foreground text-xs">
					Paste the output of <code>stat</code>, <code>inventory</code>, <code>spells</code> and
					<code>powers</code> from the game (a macro such as <code>sp^Mi^Mstat^M</code> gets them all at once).
				</p>
				<textarea
					bind:value={charText}
					class={area}
					spellcheck="false"
					placeholder="Paste the game output here"
					aria-label="Pasted game output"
					data-testid="paste-text"
				></textarea>
				<label class="flex items-center gap-2 text-sm">
					<input type="checkbox" bind:checked={unequipMissing} data-testid="paste-unequip" />
					Unequip slots the pasted inventory does not fill
				</label>
				<div class="flex flex-wrap gap-2">
					<button type="button" class={btn} onclick={fromClipboard} disabled={busy} data-testid="paste-clipboard">Paste from clipboard</button>
					<button type="button" class={primary} onclick={preview} disabled={busy || charText.trim() === ''} data-testid="paste-preview">Preview</button>
				</div>
			</section>

			<section class="flex min-h-0 flex-col gap-2 overflow-auto" aria-label="Preview" data-testid="paste-preview-panel">
				{#if !result}
					{#if busy}
						<LoadingState shape="inline" verb="Reading" label="the paste" testid="paste-reading" />
					{:else}
						<p class="text-muted-foreground text-sm">Preview shows what the paste would change before anything is applied.</p>
					{/if}
				{:else}
					{#if stale}<p class="text-warning text-sm">The text changed since this preview.</p>{/if}
					<h3 class="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">Changes to the character</h3>
					{#if changes.length === 0}
						<p class="text-sm" data-testid="paste-nochanges">Nothing on the character changes.</p>
					{:else}
						<div class="overflow-x-auto">
						<table class="w-full text-sm" data-testid="paste-changes">
							<tbody>
								{#each changes as c (c.label)}
									<tr class="border-b last:border-0">
										<td class="text-muted-foreground py-1 pr-3">{c.label}</td>
										<td class="py-1 pr-2 text-right tabular-nums line-through opacity-60">{c.before}</td>
										<td class="py-1 tabular-nums">{c.after}</td>
									</tr>
								{/each}
							</tbody>
						</table>
						</div>
					{/if}

					{#if result.prompts.length || result.events.length}
						<h3 class="text-muted-foreground mt-2 text-[11px] font-medium tracking-wide uppercase">Messages</h3>
						<ul class="space-y-1 text-sm" data-testid="paste-messages">
							{#each result.prompts as p, k (k)}
								<li class="rounded border p-2">
									<span class="whitespace-pre-wrap">{p.text}</span>
									{#if p.answer !== null}
										<span class="text-muted-foreground block text-xs">Answered: {typeof p.answer === 'string' ? (p.answer || 'Cancel') : { 6: 'Yes', 7: 'No', 2: 'Cancel' }[p.answer] ?? p.answer}</span>
									{/if}
								</li>
							{/each}
							{#each result.events as e, k (k)}
								<li class="rounded border p-2">
									{#if e.kind === 'message'}{e.text}
									{:else if e.kind === 'save'}The previous character is saved first.
									{:else if e.kind === 'clear_character'}The character tab was reset before the paste.
									{:else}MME hit an error in {e.source} ({e.number}) and stopped there.{/if}
								</li>
							{/each}
						</ul>
					{/if}
				{/if}
			</section>
		</div>
		<footer class="flex justify-end gap-2 border-t p-3">
			<button type="button" class={btn} onclick={close}>Cancel</button>
			<button type="button" class={primary} disabled={!result || stale || busy} onclick={apply} data-testid="paste-apply">Apply to character</button>
		</footer>

		{#if question}
			<QuestionDialog prompt={question.prompt} title={question.title} onanswer={question.resolve} />
		{/if}
	</div>
</div>
