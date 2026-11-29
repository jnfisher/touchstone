<script lang="ts">
	// The dialogs a context-menu action can raise: the text to copy by hand when the browser would not
	// copy for us, and a Yes/No question (MME's MsgBox).
	import { dialogs } from '$lib/dialogs.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import { Textarea } from '$lib/components/ui/textarea';
	import ResultsDialog from './ResultsDialog.svelte';
	import RouteDialog from './RouteDialog.svelte';

	let area = $state<HTMLTextAreaElement | null>(null);
</script>

<Dialog.Root open={dialogs.fallback !== undefined} onOpenChange={(o) => !o && dialogs.closeText()}>
	<Dialog.Content
		class="max-w-2xl gap-2 p-4"
		data-testid="clipboard-fallback"
		onOpenAutoFocus={(e) => {
			// the text is there to be copied: select it all, ready for the copy key
			e.preventDefault();
			area?.focus();
			area?.select();
		}}
	>
		<Dialog.Title>Copy text</Dialog.Title>
		<Dialog.Description class="text-muted-foreground text-sm">{dialogs.fallback?.note ?? ''}</Dialog.Description>
		<Textarea
			bind:ref={area}
			readonly
			rows={12}
			class="p-2 font-mono text-xs"
			value={dialogs.fallback?.text ?? ''}
			data-testid="clipboard-fallback-text"
		/>
		<div class="flex justify-end"><Button variant="outline" size="sm" onclick={() => dialogs.closeText()}>Close</Button></div>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root open={dialogs.question !== undefined} onOpenChange={(o) => !o && dialogs.question?.resolve(undefined)}>
	<Dialog.Content class="max-w-sm gap-3 p-4" data-testid="menu-question">
		{#if dialogs.question}
			{@const q = dialogs.question}
			<Dialog.Title>{q.title}</Dialog.Title>
			<Dialog.Description class="text-sm">{q.text}</Dialog.Description>
			<div class="flex justify-end gap-2">
				{#each q.choices as c (c.value)}
					<Button variant="outline" size="sm" onclick={() => q.resolve(c.value)} data-testid="menu-question-{c.value}">{c.label}</Button>
				{/each}
				<Button variant="outline" size="sm" onclick={() => q.resolve(undefined)}>Cancel</Button>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>

<ResultsDialog />
<RouteDialog />

<Dialog.Root open={dialogs.prompt !== undefined} onOpenChange={(o) => !o && dialogs.prompt?.resolve(undefined)}>
	<!-- a click that misses the dialog does not throw the typed answer away -->
	<Dialog.Content class="max-w-sm p-4" data-testid="menu-prompt" aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()}>
		{#if dialogs.prompt}
			{@const q = dialogs.prompt}
			<form
				class="flex flex-col gap-3"
				onsubmit={(e) => {
					e.preventDefault();
					q.resolve(q.value);
				}}
			>
				<Dialog.Title>{q.title}</Dialog.Title>
				<label class="flex flex-col gap-1 text-sm">
					<span class="whitespace-pre-line">{q.text}</span>
					<Input bind:value={q.value} data-testid="menu-prompt-input" />
				</label>
				<div class="flex justify-end gap-2">
					<Button type="submit" variant="outline" size="sm" data-testid="menu-prompt-ok">OK</Button>
					<Button variant="outline" size="sm" onclick={() => q.resolve(undefined)}>Cancel</Button>
				</div>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
