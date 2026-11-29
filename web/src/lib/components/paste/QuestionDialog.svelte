<script lang="ts">
	// One of MME's message or input boxes, asked by the server in the middle of a paste.
	import { Button } from '$lib/components/ui/button';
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

</script>

<div
	class="bg-background/70 absolute inset-0 z-10 flex items-center justify-center p-4"
	role="presentation"
>
	<div
		class="bg-card text-card-foreground max-h-full w-full max-w-lg overflow-auto rounded-lg border p-4 shadow-lg"
		role="alertdialog"
		aria-modal="true"
		aria-label={title}
		data-testid="paste-question"
	>
		<p class="text-muted-foreground mb-2 text-[11px] font-medium tracking-wide uppercase">{title}</p>
		<p class="mb-3 text-sm whitespace-pre-wrap" data-testid="paste-question-text">{prompt.text}</p>
		{#if prompt.kind === 'input'}
			<Input bind:value={text} class="mb-3" aria-label="Answer" data-testid="paste-question-input" />
			<div class="flex justify-end gap-2">
				<Button variant="outline" onclick={() => onanswer('')} data-testid="paste-q-cancel">Cancel</Button>
				<Button onclick={() => onanswer(text)} data-testid="paste-q-ok">OK</Button>
			</div>
		{:else}
			<!-- MME's default button is the filled one -->
			<div class="flex justify-end gap-2">
				<Button variant={prompt.default === VB_YES ? 'default' : 'outline'} onclick={() => onanswer(VB_YES)} data-testid="paste-q-yes">Yes</Button>
				<Button variant={prompt.default === VB_NO ? 'default' : 'outline'} onclick={() => onanswer(VB_NO)} data-testid="paste-q-no">No</Button>
				{#if prompt.kind === 'yes_no_cancel'}
					<Button variant={prompt.default === VB_CANCEL ? 'default' : 'outline'} onclick={() => onanswer(VB_CANCEL)} data-testid="paste-q-cancel">Cancel</Button>
				{/if}
			</div>
		{/if}
	</div>
</div>
