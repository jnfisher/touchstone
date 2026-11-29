<script lang="ts">
	import { confirmer } from '$lib/confirm.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';

	const req = $derived(confirmer.pending);
</script>

<Dialog.Root
	open={req !== undefined}
	onOpenChange={(o) => {
		// Escape, the overlay and any other close are a refusal
		if (!o) confirmer.answer(false);
	}}
>
	<Dialog.Content top class="max-w-sm gap-3 p-4" data-testid="confirm-dialog">
		<Dialog.Title>{req?.title ?? ''}</Dialog.Title>
		{#if req?.text}<Dialog.Description class="text-muted-foreground text-sm">{req.text}</Dialog.Description>{/if}
		<div class="flex justify-end gap-2">
			<Button variant="outline" data-testid="confirm-cancel" onclick={() => confirmer.answer(false)}>
				{req?.cancelLabel ?? 'Cancel'}
			</Button>
			<Button variant={req?.destructive ? 'destructive' : 'default'} data-testid="confirm-ok" onclick={() => confirmer.answer(true)}>
				{req?.confirmLabel ?? 'OK'}
			</Button>
		</div>
	</Dialog.Content>
</Dialog.Root>
