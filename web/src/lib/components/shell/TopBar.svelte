<script lang="ts">
	// What the top bar holds, left to right. The landmark itself is written in the layout.
	import { Mark } from '$lib/components/brand';
	import ActivePicker from '$lib/components/character/ActivePicker.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { getNavStore } from '$lib/navhistory.svelte';
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
	import StatusControl from './StatusControl.svelte';

	const nav = getNavStore();
</script>

<!-- the rail carries the wordmark from 1024 px -->
<a href="/" class="lg:hidden" aria-label="touchstone, home"><Mark size={24} /></a>
<div class="hidden items-center gap-1 sm:flex">
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="outline" size="icon-sm" aria-label="Back" disabled={!nav.canBack} data-testid="nav-back" onclick={() => nav.back()}>
					<ArrowLeftIcon />
				</Button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content>Back (Alt+Left)</Tooltip.Content>
	</Tooltip.Root>
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="outline" size="icon-sm" aria-label="Forward" disabled={!nav.canForward} data-testid="nav-forward" onclick={() => nav.forward()}>
					<ArrowRightIcon />
				</Button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content>Forward (Alt+Right)</Tooltip.Content>
	</Tooltip.Root>
</div>
<!-- the search field's place; empty, it still pushes the picker and the status control to the right end -->
<div class="min-w-0 flex-1" data-testid="top-search"></div>
<ActivePicker />
<StatusControl />
