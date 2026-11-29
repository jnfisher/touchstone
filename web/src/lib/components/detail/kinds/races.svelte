<script lang="ts">
	import type { Pane } from '$lib/detail';
	import RaceDetail from '../classrace/RaceDetail.svelte';
	import type { DetailContext } from '../view';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();
</script>

<RaceDetail {pane} {ctx} />
