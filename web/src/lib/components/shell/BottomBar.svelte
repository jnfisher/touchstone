<script lang="ts">
	// The navigation of narrow screens: the five groups as a bar, each opening a sheet with its links. It draws the
	// same NAV_GROUPS as the rail.
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button';
	import * as Sheet from '$lib/components/ui/sheet';
	import { NAV_GROUPS, activeGroup, isActive, type NavGroupId } from '$lib/nav';
	import { getOptionsStore } from '$lib/options.svelte';
	import type { ThemeStore } from '$lib/theme.svelte';
	import { GROUP_ICON } from './icons';

	let { theme }: { theme: ThemeStore } = $props();

	const options = getOptionsStore();
	const pathname = $derived(page.url.pathname);
	const current = $derived(activeGroup(pathname)?.id);
	let open = $state<NavGroupId>();
	const group = $derived(NAV_GROUPS.find((g) => g.id === open));

	function settings() {
		options.openSettings();
		open = undefined;
	}
</script>

{#each NAV_GROUPS as g (g.id)}
	{@const Icon = GROUP_ICON[g.id]}
	<Button
		variant="ghost"
		class="h-14 flex-1 flex-col gap-0.5 rounded-none text-[11px] {current === g.id ? 'text-primary' : ''}"
		data-testid="bar-{g.id}"
		aria-haspopup="dialog"
		aria-current={current === g.id ? 'page' : undefined}
		onclick={() => (open = g.id)}
	>
		<Icon class="size-5" aria-hidden="true" />
		{g.label}
	</Button>
{/each}

<Sheet.Root
	bind:open={
		() => open !== undefined,
		(v) => {
			if (!v) open = undefined;
		}
	}
>
	<Sheet.Content side="bottom" data-testid="bar-sheet">
		{#if group}
			<Sheet.Header>
				<Sheet.Title>{group.label}</Sheet.Title>
			</Sheet.Header>
			<ul class="flex flex-col gap-0.5">
				{#each group.items as item (item.id)}
					{@const active = isActive(item, pathname)}
					<li>
						<a
							href={item.href}
							data-testid="bar-link-{item.id}"
							aria-current={active ? 'page' : undefined}
							class="hover:bg-muted flex min-h-11 items-center rounded-md px-3 text-sm {active ? 'bg-muted font-medium' : ''}"
							onclick={() => (open = undefined)}
						>
							{item.label}
						</a>
					</li>
				{/each}
			</ul>
			{#if group.id === 'you'}
				<div class="flex flex-col gap-0.5 border-t pt-3">
					<Button variant="ghost" class="min-h-11 justify-start px-3" data-testid="bar-settings" onclick={settings}>
						Settings
					</Button>
					<Button variant="ghost" class="min-h-11 justify-start px-3" data-testid="bar-theme" onclick={() => theme.toggle()}>
						{theme.current === 'dark' ? 'Light theme' : 'Dark theme'}
					</Button>
				</div>
			{/if}
		{/if}
	</Sheet.Content>
</Sheet.Root>
