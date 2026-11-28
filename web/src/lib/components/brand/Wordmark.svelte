<script lang="ts">
	import { cn } from '$lib/utils';
	import Mark from './Mark.svelte';

	let { size = 'md', class: className }: { size?: 'sm' | 'md'; class?: string } = $props();
</script>

<span
	data-slot="wordmark"
	class={cn('inline-flex items-center gap-2 font-display font-bold tracking-tight', className)}
>
	<Mark size={size === 'md' ? 22 : 18} />
	<span class={size === 'md' ? 'text-lg' : 'text-base'}>touchstone</span>
</span>
