<script lang="ts">
	// A record shown on its own (the page at its address): it asks for its pane itself, with the same body
	// the list's panel sends, so the two show the same values.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { getCharacterStore, openLastCharacter } from '$lib/character.svelte';
	import { COMPARE_KINDS, type CompareKind } from '$lib/compare';
	import { getCompareStore } from '$lib/compare.svelte';
	import { paneBody, paneKind } from '$lib/detail';
	import { roomsView } from '$lib/explorer-state.svelte';
	import { pathForTarget } from '$lib/follow';
	import { getGlobalFilterStore } from '$lib/globalfilter.svelte';
	import { createMenuActions } from '$lib/menuactions.svelte';
	import { getDamageStore } from '$lib/monsterdamage.svelte';
	import { getMonsterFilterStore } from '$lib/monsters.svelte';
	import { getOptionsStore } from '$lib/options.svelte';
	import type { SectionSlug } from '$lib/sections';
	import { getSettingsStore } from '$lib/settings.svelte';
	import { EmptyState } from '$lib/components/state';
	import { notFound, RECORD_NOUN } from '$lib/states';
	import DetailView from './DetailView.svelte';
	import { clipLines, compareAction, copyAction, copyPaneText, openHrefFor, roomListOf } from './host';
	import { createPaneLoader } from './pane.svelte';
	import type { DetailContext } from './view';

	let {
		slug,
		number,
		mode = 'page'
	}: {
		slug: SectionSlug;
		number: number;
		mode?: 'panel' | 'page';
	} = $props();

	const store = getCharacterStore();
	const settings = getSettingsStore();
	const bar = getGlobalFilterStore();
	const monsterBoxes = getMonsterFilterStore();
	const damage = getDamageStore();
	const options = getOptionsStore();
	// the pane is worked out for the character the lists use
	onMount(() => {
		void settings.load();
		void openLastCharacter(store);
	});

	const kind = $derived(paneKind(slug));
	const loader = createPaneLoader();

	// The shop's Charm box is left out: the shop's own view asks for its prices. The monster boxes are sent
	// because the monster pane's damage and lair lines depend on the party, as in the list's panel.
	const request = $derived.by(() => {
		const k = kind;
		if (!k) return undefined;
		void monsterBoxes.reachRev;
		// the server writes record numbers into the text or leaves them out by this setting
		void settings.current.hide_record_numbers;
		if (k === 'monsters') void damage.version;
		const body = paneBody($state.snapshot(store.doc), $state.snapshot(bar.filter), {
			shopsFirst: k === 'items' && settings.current.shops_first,
			keepCharacter: k === 'monsters',
			options: k === 'monsters' ? { monsters: $state.snapshot(monsterBoxes.controls) } : undefined
		});
		return { kind: k, number, body };
	});
	$effect(() => {
		loader.load(request);
		return () => loader.cancel();
	});

	const onLink: DetailContext['onLink'] = (t, from) => {
		const rooms = roomListOf(t, from);
		if (rooms) {
			roomsView.list = rooms;
			void goto('/rooms');
			return;
		}
		void pathForTarget(t).then((to) => {
			if (to) void goto(to);
		});
	};

	const pinKind = $derived(
		(COMPARE_KINDS as readonly string[]).includes(slug) ? (slug as CompareKind) : undefined
	);
	const cmp = getCompareStore();
	const actions = $derived([
		...(pinKind
			? [compareAction(cmp.has(pinKind, number), () => createMenuActions().addToCompare(pinKind, number, true))]
			: []),
		// A monster's pane has no text: the copy is the list's "Copy Details" of its lines.
		copyAction(() => {
			const pane = loader.pane;
			if (pane?.lines?.length) {
				return createMenuActions().run('copyDetail', { list: 'monsters', number, lines: clipLines(pane.lines) });
			}
			return copyPaneText(pane?.text ?? '');
		})
	]);
</script>

{#if !kind || loader.status === 404}
	<EmptyState pose="stumped" {...notFound(RECORD_NOUN[slug] ?? `${slug} record`, String(number))} testid="not-found" />
{:else}
	<DetailView
		{kind}
		{slug}
		{number}
		pane={loader.pane}
		error={loader.error}
		{mode}
		hideNumbers={settings.current.hide_record_numbers}
		hasCharacter={request?.body.character !== undefined}
		openHref={mode === 'panel' ? openHrefFor(page.url.pathname, slug, number) : undefined}
		extraActions={actions}
		{onLink}
		onReachCompute={slug === 'monsters' ? () => void options.reachRow() : undefined}
	/>
{/if}
