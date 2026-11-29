<script lang="ts">
	// One of MME's message or input boxes, asked by the server in the middle of a paste.
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import { VB_CANCEL, VB_NO, VB_YES, type Answer, type Prompt } from '$lib/paste';

	let {
		prompt,
		title = 'Paste',
		onanswer
	}: { prompt: Prompt; title?: string; onanswer: (a: Answer | undefined) => void } = $props();

	let text = $state('');
	$effect(() => {
		text = typeof prompt.default === 'string' ? prompt.default : '';
	});

	let content = $state<HTMLElement | null>(null);
</script>

<!-- The paste waits on the answer, so only one of the buttons closes this: Escape and a click outside do not. -->
<Dialog.Root open>
	<Dialog.Content
		bind:ref={content}
		class="bg-card text-card-foreground max-w-lg overflow-auto p-4"
		data-testid="paste-question"
		onEscapeKeydown={(e) => e.preventDefault()}
		onInteractOutside={(e) => e.preventDefault()}
		onOpenAutoFocus={(e) => {
			// focus starts on MME's default button, so Enter answers as it does in MME's message box; an input
			// box has none and starts in its text box, the first control
			const el = content?.querySelector<HTMLElement>('[data-default]');
			if (!el) return;
			e.preventDefault();
			el.focus();
		}}
	>
		<Dialog.Title class="text-muted-foreground mb-2 text-[11px] font-medium tracking-wide uppercase">{title}</Dialog.Title>
		<Dialog.Description class="text-card-foreground mb-3 whitespace-pre-wrap" data-testid="paste-question-text">{prompt.text}</Dialog.Description>
		{#if prompt.kind === 'input'}
			<Input bind:value={text} class="mb-3" aria-label="Answer" data-testid="paste-question-input" />
			<div class="flex justify-end gap-2">
				<Button variant="outline" onclick={() => onanswer('')} data-testid="paste-q-cancel">Cancel</Button>
				<Button onclick={() => onanswer(text)} data-testid="paste-q-ok">OK</Button>
			</div>
		{:else}
			<!-- MME's default button is the filled one -->
			<div class="flex justify-end gap-2">
				{@render choice(VB_YES, 'Yes', 'paste-q-yes')}
				{@render choice(VB_NO, 'No', 'paste-q-no')}
				{#if prompt.kind === 'yes_no_cancel'}{@render choice(VB_CANCEL, 'Cancel', 'paste-q-cancel')}{/if}
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>

{#snippet choice(value: number, label: string, testid: string)}
	<Button
		variant={prompt.default === value ? 'default' : 'outline'}
		data-default={prompt.default === value ? '' : undefined}
		onclick={() => onanswer(value)}
		data-testid={testid}>{label}</Button
	>
{/snippet}
