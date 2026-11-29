<script lang="ts">
	// The left rail of wide screens: every section and tool as a plain link, so each opens in a new browser tab.
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button';
	import { Wordmark } from '$lib/components/brand';
	import { NAV_GROUPS, isActive } from '$lib/nav';
	import type { ThemeStore } from '$lib/theme.svelte';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import SunIcon from '@lucide/svelte/icons/sun';

	let { theme }: { theme: ThemeStore } = $props();

	const pathname = $derived(page.url.pathname);
	const dark = $derived(theme.current === 'dark');
</script>

<div class="flex h-full flex-col">
	<a href="/" aria-label="touchstone, home" data-testid="rail-home" class="flex h-12 shrink-0 items-center px-3">
		<Wordmark />
	</a>
	<!-- px-1, not more: the longest label, "Monster Attack Simulator", has to fit the 208 px rail whole -->
	<div class="min-h-0 flex-1 overflow-y-auto px-1 pb-2">
		{#each NAV_GROUPS as group (group.id)}
			<h2
				class="text-muted-foreground mt-3 mb-1 px-3 text-[11px] font-medium tracking-wide uppercase"
				data-testid="rail-group-{group.id}"
			>
				{group.label}
			</h2>
			<ul>
				{#each group.items as item (item.id)}
					{@const active = isActive(item, pathname)}
					<li>
						<a
							href={item.href}
							data-testid="rail-{item.id}"
							aria-current={active ? 'page' : undefined}
							class="flex h-8 items-center rounded-md border-l-2 px-3 text-sm {active
								? 'border-primary bg-muted text-foreground font-medium'
								: 'text-muted-foreground hover:bg-muted hover:text-foreground border-transparent'}"
						>
							<span class="truncate">{item.label}</span>
						</a>
					</li>
				{/each}
			</ul>
		{/each}
	</div>
	<div class="flex shrink-0 items-center gap-1 border-t p-2">
		<Button
			href="/settings"
			variant="ghost"
			size="icon-sm"
			aria-label="Settings"
			aria-current={pathname === '/settings' ? 'page' : undefined}
			class={pathname === '/settings' ? 'bg-muted text-foreground' : ''}
			data-testid="settings-button"
		>
			<SettingsIcon />
		</Button>
		<Button
			variant="ghost"
			size="icon-sm"
			aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
			data-testid="theme-toggle"
			onclick={() => theme.toggle()}
		>
			{#if dark}<SunIcon />{:else}<MoonIcon />{/if}
		</Button>
	</div>
</div>
