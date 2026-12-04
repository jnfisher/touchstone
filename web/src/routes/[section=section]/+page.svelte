<script lang="ts">
	import { page } from '$app/state';
	import BossesTab from '$lib/components/bosses/BossesTab.svelte';
	import ChestsTab from '$lib/components/chests/ChestsTab.svelte';
	import ComparePage from '$lib/components/compare/ComparePage.svelte';
	import ExplorerView from '$lib/components/ExplorerView.svelte';
	import { explorerFor } from '$lib/explorers';
	import { SECTIONS } from '$lib/sections';

	const slug = $derived(page.params.section ?? '');
	const label = $derived(SECTIONS.find((s) => s.slug === slug)?.label ?? '');
	const explorer = $derived(explorerFor(slug));
</script>

{#if slug === 'chests'}
	<ChestsTab />
{:else if slug === 'bosses'}
	<BossesTab />
{:else if slug === 'compare'}
	<ComparePage />
{:else if explorer}
	<!-- Keyed by tab so each tab gets its own grid, search text and scroll position. -->
	{#key slug}
		<ExplorerView {explorer} title={label} />
	{/key}
{:else}
	<p class="text-muted-foreground">{label}: not built yet.</p>
{/if}
