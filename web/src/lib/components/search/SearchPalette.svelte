<script lang="ts">
	import { goto } from '$app/navigation';
	import { Basil } from '$lib/components/brand';
	import { Button } from '$lib/components/ui/button';
	import * as Command from '$lib/components/ui/command';
	import * as Dialog from '$lib/components/ui/dialog';
	import { getSearchStore } from '$lib/search.svelte';
	import type { SearchEntry } from '$lib/search';
	import { getSettingsStore } from '$lib/settings.svelte';

	const store = getSearchStore();
	const settings = getSettingsStore();

	function pick(e: SearchEntry) {
		store.hide();
		void goto(e.href);
	}
</script>

<Dialog.Root bind:open={() => store.open, (v) => (v ? void store.show() : store.hide())}>
	<Dialog.Content class="top-[12%] translate-y-0 overflow-hidden p-0 sm:max-w-xl" data-testid="search-palette" aria-describedby={undefined}>
		<Dialog.Title class="sr-only">Search</Dialog.Title>
		<Command.Root shouldFilter={false} loop>
			<Command.Input placeholder="Search records, rooms and pages" data-testid="search-input" bind:value={() => store.query, (v) => store.setQuery(v)} />
			<Command.List data-testid="search-results">
				{#if store.status === 'loading'}
					<div class="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground" data-testid="search-loading">
						<Basil pose="working" size={56} />
						<span>Reading the lists...</span>
					</div>
				{:else if store.status === 'error'}
					<div class="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
						<Basil pose="stumped" size={56} />
						<span role="alert">The lists could not be read: {store.error}</span>
						<Button variant="outline" size="sm" onclick={() => { store.refresh(); void store.show(); }}>Try again</Button>
					</div>
				{:else}
					{#each store.groups as g (g.kind)}
						<Command.Group heading={g.label}>
							{#each g.entries as e (e.id)}
								<Command.Item value="{e.kind}:{e.id}" data-testid="search-item" data-kind={e.kind} onSelect={() => pick(e)}>
									<span class="min-w-0 truncate">{e.name}</span>
									{#if e.kind === 'rooms'}
										<Command.Shortcut>{e.id}</Command.Shortcut>
									{:else if e.number !== undefined && !settings.current.hide_record_numbers}
										<Command.Shortcut>#{e.number}</Command.Shortcut>
									{/if}
								</Command.Item>
							{/each}
							{#if g.more > 0}
								<div class="px-2 py-1.5 text-xs text-muted-foreground">and {g.more} more: keep typing</div>
							{/if}
						</Command.Group>
					{/each}
					{#if store.query.trim() !== '' && store.groups.length === 0 && !store.roomsBusy}
						<div class="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground" data-testid="search-empty">
							<Basil pose="stumped" size={56} />
							<span>Nothing is called that.</span>
						</div>
					{/if}
				{/if}
			</Command.List>
		</Command.Root>
		<div class="flex items-center gap-2 border-t px-3 py-1.5 text-xs text-muted-foreground" data-testid="search-hint">
			<Basil pose="assaying" size={20} />
			<span>A name or a record number. 1/224 opens a room.</span>
			{#if store.roomsBusy}<span class="ml-auto">Searching rooms...</span>{/if}
		</div>
	</Dialog.Content>
</Dialog.Root>
