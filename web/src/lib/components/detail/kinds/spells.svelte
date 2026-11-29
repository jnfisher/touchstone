<script lang="ts">
	import type { Pane } from '$lib/detail';
	import SpellDetail from '../spell/SpellDetail.svelte';
	import type { DetailContext } from '../view';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();
</script>

<SpellDetail {pane} {ctx} />
