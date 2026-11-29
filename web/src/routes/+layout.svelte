<script lang="ts">
	import '../app.css';
	import { onMount, untrack } from 'svelte';
	import favicon from '$lib/assets/favicon.svg';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { isEditable, listFilterIn, modalOpen, shortcutFor } from '$lib/shortcuts';
	import { getThemeStore } from '$lib/theme.svelte';
	import { getViewStore } from '$lib/view.svelte';
	import { pageTitle } from '$lib/view';
	import { getActiveCharacter, getCharacterStore } from '$lib/character.svelte';
	import { getInfoStore } from '$lib/info.svelte';
	import ItemHover from '$lib/components/ItemHover.svelte';
	import MenuDialogs from '$lib/components/MenuDialogs.svelte';
	import PasteDialog from '$lib/components/paste/PasteDialog.svelte';
	import SearchPalette from '$lib/components/search/SearchPalette.svelte';
	import { getSearchStore } from '$lib/search.svelte';
	import BottomBar from '$lib/components/shell/BottomBar.svelte';
	import Rail from '$lib/components/shell/Rail.svelte';
	import TopBar from '$lib/components/shell/TopBar.svelte';
	import { getOptionsStore } from '$lib/options.svelte';
	import { setNotifier } from '$lib/notify';
	import { UNREACHABLE } from '$lib/states';
	import { ConfirmDialog, ErrorState } from '$lib/components/state';
	import { Toaster, toast } from '$lib/components/ui/sonner';
	import { getSettingsStore } from '$lib/settings.svelte';

	let { children } = $props();

	const theme = getThemeStore();
	const view = getViewStore();
	const character = getCharacterStore();
	const activeChar = getActiveCharacter();
	const infoStore = getInfoStore();
	// the roster, the open sheet and the active character follow a reload of the live database (the load number)
	$effect(() => infoStore.use());
	onMount(() => void activeChar.start());
	let lastLoad: number | undefined;
	$effect(() => {
		const n = infoStore.current?.load_count;
		untrack(() => {
			if (n !== undefined && lastLoad !== undefined && n !== lastLoad) {
				void activeChar.sync();
				// the tables the search indexed changed with the database; an open palette would otherwise sit on
				// the dropped index until it is closed and opened again
				const search = getSearchStore();
				search.refresh();
				if (search.open) void search.show();
			}
			if (n !== undefined) lastLoad = n;
		});
	});
	// some pages read the saved settings without loading them (the Rooms list)
	onMount(() => void getSettingsStore().load());
	const options = getOptionsStore();
	// stores say notify.error(...); the toaster mounted below shows it
	$effect(() => setNotifier({ info: (t) => toast(t), success: (t) => toast.success(t), error: (t) => toast.error(t) }));
	const title = $derived(pageTitle(view.options, character.doc.name));

	function onKey(e: KeyboardEvent) {
		const sc = shortcutFor(e, isEditable(e.target as HTMLElement | null));
		if (sc === 'search') {
			const search = getSearchStore();
			// over another dialog the key is not a shortcut, and the browser keeps it
			if (!search.open && modalOpen(document)) return;
			e.preventDefault();
			e.stopPropagation();
			if (search.open) search.hide();
			else void search.show();
			return;
		}
		if (sc !== 'filter') return;
		// a page with no list keeps the key: there it is just a character
		const box = listFilterIn(document);
		if (!box) return;
		e.preventDefault();
		e.stopPropagation();
		box.focus();
	}
	// In the capture phase on the window, so it runs before the grid's own capture listener, which takes every
	// single character as type-to-find.
	$effect(() => {
		window.addEventListener('keydown', onKey, true);
		return () => window.removeEventListener('keydown', onKey, true);
	});
</script>

<svelte:head>
	<title>{title}</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<Tooltip.Provider delayDuration={Tooltip.HINT_DELAY_MS}>
	<a
		href="#main"
		class="bg-background text-foreground sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:rounded-md focus:border focus:px-3 focus:py-1.5">Skip to content</a
	>
	<div class="flex h-dvh">
		<nav aria-label="Sections" data-testid="rail" class="bg-card hidden w-52 shrink-0 border-r lg:block"><Rail {theme} /></nav>
		<div class="flex min-w-0 flex-1 flex-col">
			<header data-testid="top-bar" class="flex min-h-12 shrink-0 items-center gap-2 border-b px-3 pt-[env(safe-area-inset-top)]"><TopBar /></header>
			<main id="main" tabindex="-1" class="min-h-0 flex-1 p-2 outline-none sm:p-4">{#if infoStore.error && !infoStore.current}
					<ErrorState
						title={UNREACHABLE.title}
						text={UNREACHABLE.text}
						error={infoStore.error}
						onretry={() => void infoStore.refresh()}
						testid="unreachable"
					/>
				{:else}
					{@render children()}
				{/if}
			</main>
			<nav aria-label="Sections" data-testid="bottom-bar" class="bg-card flex shrink-0 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"><BottomBar {theme} /></nav>
		</div>
	</div>
	<MenuDialogs />
	<ItemHover />
	<Toaster theme={theme.current} />
	<ConfirmDialog />
	<SearchPalette />
	{#if options.pasteOpen}
		<PasteDialog store={character} onclose={() => (options.pasteOpen = false)} />
	{/if}
</Tooltip.Provider>
