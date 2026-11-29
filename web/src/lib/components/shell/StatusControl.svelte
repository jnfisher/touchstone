<script lang="ts">
	// The one place that says where the data comes from: which rules profile, which database, and for a live
	// database the reload. It took over the header's profile badge, refresh button and info popover.
	import { onDestroy, onMount } from 'svelte';
	import { Basil, type Pose } from '$lib/components/brand';
	import { ErrorState, LoadingState } from '$lib/components/state';
	import { Button } from '$lib/components/ui/button';
	import * as Popover from '$lib/components/ui/popover';
	import {
		infoLines,
		profileBadgeTitle,
		profileLines,
		sourceLabel,
		statusLabel,
		statusState,
		type StatusState
	} from '$lib/info';
	import { getInfoStore, isLive } from '$lib/info.svelte';
	import RefreshIcon from '@lucide/svelte/icons/refresh-cw';

	const store = getInfoStore();
	onMount(() => store.use());

	const info = $derived(store.current);
	const status = $derived(
		statusState({ info, error: store.error, reloading: store.reloading, reloadError: store.reloadError })
	);
	const label = $derived(statusLabel(info, status));
	const lines = $derived(info ? infoLines(info) : []);
	const rules = $derived(info ? profileLines(info) : []);

	const DOT: Record<StatusState, string> = {
		ok: 'bg-positive',
		loading: 'bg-muted-foreground',
		reloading: 'bg-primary animate-pulse',
		error: 'bg-destructive'
	};
	const POSE: Record<StatusState, Pose> = {
		ok: 'assaying',
		loading: 'working',
		reloading: 'working',
		error: 'stumped'
	};

	let note = $state<string>();
	let noteTimer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(noteTimer));

	// Nothing reloads on its own: the game commits constantly and a rebuild costs the server about a second of CPU.
	async function reload() {
		const r = await store.reload();
		note = r && !r.error ? (r.reloaded ? 'Game data reloaded' : 'No changes since the last load') : undefined;
		// the outcome is news for a moment; a failure stays, because the store keeps it until the next reload
		clearTimeout(noteTimer);
		noteTimer = setTimeout(() => (note = undefined), 5000);
	}

	const dl = 'grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm';
	// counts and version numbers line up in the number face; a path or a name reads as text
	const value = (v: string) => (/^[\d,.]+$/.test(v) ? 'num' : 'text-right');
</script>

<Popover.Root
	onOpenChange={(open) => {
		// the poll is 30 seconds apart; someone who opens this wants the numbers as they are now
		if (open) void store.refresh();
	}}
>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="outline"
				size="sm"
				data-testid="status-control"
				data-state={status}
				aria-label="Data source: {label}"
			>
				<span class="size-2 rounded-full {DOT[status]}" aria-hidden="true"></span>
				<span data-testid="profile-badge" data-profile={info?.profile?.name ?? 'stock'} class="hidden sm:inline">
					{label}
				</span>
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content align="end" class="w-80 max-w-[calc(100vw-1rem)]" data-testid="info-popover">
		<div class="mb-3 flex items-center gap-3">
			<Basil size={48} pose={POSE[status]} />
			<div class="min-w-0">
				<h2 class="text-sm font-semibold">Data source</h2>
				{#if info}
					<p class="text-muted-foreground text-xs">{sourceLabel(info)}</p>
					<p class="text-muted-foreground text-xs">{profileBadgeTitle(info)}</p>
				{/if}
			</div>
		</div>
		{#if info}
			<h3 class="mb-1 text-sm font-semibold">Database</h3>
			<dl class={dl}>
				{#each lines as l (l.label)}
					<dt class="text-muted-foreground">{l.label}</dt>
					<dd class="{value(l.value)} min-w-0 break-words">{l.value}</dd>
				{/each}
			</dl>
			{#if rules.length}
				<h3 class="mt-3 mb-1 text-sm font-semibold">Rules profile</h3>
				<dl class={dl} data-testid="profile-lines">
					{#each rules as l (l.label)}
						<dt class="text-muted-foreground">{l.label}</dt>
						<dd class="{value(l.value)} min-w-0 break-words">{l.value}</dd>
					{/each}
				</dl>
			{/if}
		{:else if store.error}
			<ErrorState inline error={store.error} />
		{:else}
			<LoadingState shape="inline" label="the data source" testid="status-loading" />
		{/if}
		{#if isLive(info)}
			<div class="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
				<Button variant="outline" size="sm" data-testid="refresh-button" disabled={store.reloading} onclick={reload}>
					<RefreshIcon class={store.reloading ? 'animate-spin' : ''} />
					Reload game data
				</Button>
				<span
					role="status"
					data-testid="refresh-note"
					class="min-w-0 text-xs break-words {store.reloadError ? 'text-destructive' : 'text-muted-foreground'}"
				>
					{#if store.reloadError}Reload failed: {store.reloadError}{:else if note}{note}{/if}
				</span>
			</div>
		{/if}
	</Popover.Content>
</Popover.Root>
