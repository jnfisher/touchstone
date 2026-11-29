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

{#if inline && onretry}
	<!-- a <p> cannot hold the button, so only the line with one is a block -->
	<div role="alert" data-slot="error-state" data-testid={testid} class={cn('flex flex-wrap items-center gap-2 text-sm', className)}>
		<p class="text-destructive">{title ? `${title}: ${error}` : error}</p>
		<Button variant="outline" size="xs" data-testid="{testid}-retry" onclick={onretry}>Try again</Button>
	</div>
{:else if inline}
	<p role="alert" data-slot="error-state" data-testid={testid} class={cn('text-destructive text-sm', className)}>
		{title ? `${title}: ${error}` : error}
	</p>
{:else}
	<div role="alert" data-slot="error-state" data-testid={testid} class={cn('flex flex-col items-center gap-2 py-6 text-center text-sm', className)}>
		{#if pose !== 'none'}<Basil {pose} size={72} />{/if}
		<p class="font-medium">{heading}</p>
		{#if text}<p class="text-muted-foreground max-w-sm">{text}</p>{/if}
		<p class="text-muted-foreground font-mono text-xs break-words">{error}</p>
		{#if onretry}
			<Button variant="outline" size="sm" data-testid="{testid}-retry" onclick={onretry}>Try again</Button>
		{/if}
	</div>
{/if}
