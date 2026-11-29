<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { kindOfFacts } from '$lib/art';
	import ItemArt from '$lib/components/ItemArt.svelte';
	import type { Pane, PaneKind, RefTarget } from '$lib/detail';
	import type { SectionSlug } from '$lib/sections';
	import DetailActions from './DetailActions.svelte';
	import DetailHeader from './DetailHeader.svelte';
	import { ErrorState, LoadingState } from '$lib/components/state';
	import GenericBody from './GenericBody.svelte';
	import SourcesTable from './SourcesTable.svelte';
	import StatTiles from './StatTiles.svelte';
	import { kindLogic } from './registry';
	import { linkFrom, type DetailAction, type DetailContext } from './view';

	type Body = Component<{ pane: Pane; ctx: DetailContext }>;
	// A kind adds its sections by dropping kinds/<kind>.svelte; nothing here names the kinds.
	const BODIES = import.meta.glob<Body>('./kinds/*.svelte', { eager: true, import: 'default' });

	let {
		kind,
		slug,
		number,
		pane,
		error,
		mode = 'panel',
		title,
		hasCharacter = false,
		hideNumbers = false,
		openHref,
		extraActions = [],
		onLink,
		onMenu,
		onRoute,
		onReachCompute,
		media,
		before,
		children
	}: {
		kind: PaneKind;
		slug: SectionSlug;
		number: number;
		/** The server's pane for the record (`/api/detail`); absent while it loads. */
		pane?: Pane;
		error?: string;
		mode?: 'panel' | 'page';
		/** The name to show until the pane arrives. */
		title?: string;
		hasCharacter?: boolean;
		hideNumbers?: boolean;
		/** Offered as "Open page" only when the host has a page to open. */
		openHref?: string;
		extraActions?: DetailAction[];
		onLink?: DetailContext['onLink'];
		onMenu?: DetailContext['onMenu'];
		onRoute?: DetailContext['onRoute'];
		onReachCompute?: DetailContext['onReachCompute'];
		media?: Snippet;
		/** Controls that sit above the body (the shop's charm box). */
		before?: Snippet;
		children?: Snippet;
	} = $props();

	const ctx: DetailContext = $derived({
		kind,
		slug,
		number,
		mode,
		hasCharacter,
		hideNumbers,
		onLink,
		onMenu,
		onRoute,
		onReachCompute
	});
	const logic = $derived(kindLogic(kind));
	const Body: Body = $derived(BODIES[`./kinds/${kind}.svelte`] ?? GenericBody);
	const header = $derived(pane?.header ?? { name: title ?? '', number, badges: [] });
	const actions = $derived.by(() => {
		const list: DetailAction[] = [...(pane ? (logic.actions?.(pane, ctx) ?? []) : []), ...extraActions];
		if (openHref) list.push({ id: 'open', label: 'Open page', href: openHref });
		return list;
	});
	const tiles = $derived(pane ? (logic.tiles?.(pane, ctx) ?? []) : []);
	// Without a handler from the host, a target with no address stays plain text.
	const sourceLink = $derived(
		onLink && pane ? (t: RefTarget, index: number) => onLink(t, linkFrom(pane.references[index])) : undefined
	);
</script>

{#snippet itemMedia()}
	<ItemArt {number} kind={kindOfFacts(pane?.item)} size={mode === 'page' ? 'xl' : 'lg'} zoom name={header.name} />
{/snippet}

<article
	data-testid="detail"
	data-kind={kind}
	data-mode={mode}
	class={mode === 'page'
		? 'mx-auto max-w-4xl text-sm'
		: 'bg-card h-full overflow-auto rounded-md border text-[13px] leading-5'}
>
	<DetailHeader {header} {mode} hideNumber={hideNumbers} media={media ?? (kind === 'items' ? itemMedia : undefined)} />
	<div class="flex flex-col gap-3 p-3">
		<DetailActions {actions} />
		{#if pane}<StatTiles {tiles} />{/if}
		<!-- The host's own parts are not the pane's: the Weapon Simulator's numbers stand when the item pane fails or is on its way. -->
		{@render before?.()}
		{#if !pane}
			{#if error}
				<ErrorState what="the details" {error} testid="detail-error" />
			{:else}
				<LoadingState label="details" shape="panel" testid="pane-loading" />
			{/if}
			{@render children?.()}
		{:else}
			<div data-testid="detail-body">
				<Body {pane} {ctx} />
			</div>
			{@render children?.()}
			<SourcesTable
				sources={pane.sources}
				titles={logic.sourceTitles}
				heading={logic.sourcesHeading}
				onLink={sourceLink}
				onMenu={(index) => onMenu?.({ part: 'ref', index })}
			/>
		{/if}
	</div>
</article>
