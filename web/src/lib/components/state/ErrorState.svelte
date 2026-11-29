<script lang="ts">
	import { Basil, type Pose } from '$lib/components/brand';
	import { Button } from '$lib/components/ui/button';
	import { loadFailed } from '$lib/states';
	import { cn } from '$lib/utils';

	let {
		error,
		what,
		title,
		text,
		onretry,
		inline = false,
		pose = 'stumped',
		testid = 'error',
		class: className
	}: {
		error: string;
		what?: string;
		title?: string;
		text?: string;
		onretry?: () => void;
		inline?: boolean;
		pose?: Pose | 'none';
		testid?: string;
		class?: string;
	} = $props();

	const heading = $derived(title ?? (what ? loadFailed(what) : 'Something went wrong.'));
</script>

{#if inline}
	<p role="alert" data-slot="error-state" data-testid={testid} class={cn('text-destructive text-sm', className)}>
		{title ? `${title}: ${error}` : error}
	</p>
{:else}
	<div role="alert" data-slot="error-state" data-testid={testid} class={cn('flex flex-col items-center gap-2 py-6 text-center', className)}>
		{#if pose !== 'none'}<Basil {pose} size={72} />{/if}
		<p class="text-sm font-medium">{heading}</p>
		{#if text}<p class="text-muted-foreground max-w-sm text-sm">{text}</p>{/if}
		<p class="text-muted-foreground font-mono text-xs break-words">{error}</p>
		{#if onretry}
			<Button variant="outline" size="sm" data-testid="{testid}-retry" onclick={onretry}>Try again</Button>
		{/if}
	</div>
{/if}
