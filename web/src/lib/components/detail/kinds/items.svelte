<script lang="ts">
	import type { Pane } from '$lib/detail';
	import ItemDetail from '../item/ItemDetail.svelte';
	import type { DetailContext } from '../view';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();
</script>

<ItemDetail {pane} {ctx} />
