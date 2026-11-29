<script lang="ts">
	import '../app.css';
	import { onMount, untrack } from 'svelte';
	import favicon from '$lib/assets/favicon.svg';
	import { page } from '$app/state';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { showsGlobalFilter } from '$lib/nav';
	import { LIST_FILTER_ATTR, isEditable, shortcutFor } from '$lib/shortcuts';
	import { createThemeStore } from '$lib/theme.svelte';
	import { createViewStore } from '$lib/view.svelte';
	import { pageTitle } from '$lib/view';
	import { getActiveCharacter, getCharacterStore } from '$lib/character.svelte';
	import { getInfoStore } from '$lib/info.svelte';
	import GlobalFilterBar from '$lib/components/GlobalFilterBar.svelte';
	import ItemHover from '$lib/components/ItemHover.svelte';
	import MenuDialogs from '$lib/components/MenuDialogs.svelte';
	import PasteDialog from '$lib/components/paste/PasteDialog.svelte';
	import BottomBar from '$lib/components/shell/BottomBar.svelte';
	import Rail from '$lib/components/shell/Rail.svelte';
	import TopBar from '$lib/components/shell/TopBar.svelte';
	import { getOptionsStore } from '$lib/options.svelte';
	import { getSettingsStore } from '$lib/settings.svelte';
	import { getNavStore } from '$lib/navhistory.svelte';
	import SpellBookDialog from '$lib/components/SpellBookDialog.svelte';
	import SettingsDialog from '$lib/components/settings/SettingsDialog.svelte';

	let { children } = $props();

	const theme = createThemeStore(
		typeof localStorage === 'undefined' ? undefined : localStorage,
		(t) => document.documentElement.classList.toggle('dark', t === 'dark')
	);

	const view = createViewStore(typeof localStorage === 'undefined' ? undefined : localStorage);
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
			if (n !== undefined && lastLoad !== undefined && n !== lastLoad) void activeChar.sync();
			if (n !== undefined) lastLoad = n;
		});
	});
	// some pages read the saved settings without loading them (the Rooms list, the add-to-compare jump)
	onMount(() => void getSettingsStore().load());
	const options = getOptionsStore();
	const nav = getNavStore();
	// the app's own back/forward list (MME's nav history): every page the router shows is a visit
	$effect(() => {
		const path = page.url.pathname;
		untrack(() => nav.shown(path));
	});
	const title = $derived(pageTitle(view.options, character.doc.name));

	// the pop-out map (frmMap) is a window of its own: no rail or top bar
	const bare = $derived(page.url.pathname === '/map');

	function onKey(e: KeyboardEvent) {
		// Alt+Left / Alt+Right: the browser's own history shortcut is kept when ours has nowhere to go
		if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
			if ((e.key === 'ArrowLeft' ? nav.back() : nav.forward())) e.preventDefault();
			return;
		}
		if (shortcutFor(e, isEditable(e.target as HTMLElement | null)) !== 'filter') return;
		// a page with no list keeps the key: there it is just a character
		const box = document.querySelector<HTMLElement>(`[${LIST_FILTER_ATTR}]`);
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

<Tooltip.Provider>
	{#if bare}
		<main class="h-dvh overflow-auto p-3" data-testid="popout-main">
			{@render children()}
		</main>
	{:else}
		<div class="flex h-dvh">
			<nav aria-label="Sections" data-testid="rail" class="bg-card hidden w-52 shrink-0 border-r lg:block"><Rail {theme} /></nav>
			<div class="flex min-w-0 flex-1 flex-col">
				<header data-testid="top-bar" class="flex h-12 shrink-0 items-center gap-2 border-b px-3"><TopBar /></header>
				{#if showsGlobalFilter(page.url.pathname)}<GlobalFilterBar />{/if}
				<main id="main" tabindex="-1" class="min-h-0 flex-1 p-2 outline-none sm:p-4">{@render children()}</main>
				<nav aria-label="Sections" data-testid="bottom-bar" class="bg-card flex shrink-0 border-t lg:hidden"><BottomBar {theme} /></nav>
			</div>
		</div>
	{/if}
	<MenuDialogs />
	<ItemHover />
	{#if options.notice}
		<div role="alert" class="bg-popover text-popover-foreground fixed right-3 bottom-3 z-[70] flex items-center gap-3 rounded-md border px-3 py-2 text-sm shadow-md" data-testid="options-notice">
			<span>{options.notice}</span>
			<button type="button" class="border-input hover:bg-accent h-6 rounded-md border px-2 text-xs" onclick={() => options.dismissNotice()}>OK</button>
		</div>
	{/if}
	<SettingsDialog bind:open={options.settingsOpen} {theme} {view} />
	<SpellBookDialog />
	{#if options.pasteOpen}
		<PasteDialog store={character} onclose={() => (options.pasteOpen = false)} />
	{/if}
</Tooltip.Provider>
