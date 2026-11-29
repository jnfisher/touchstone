<script lang="ts">
	import type { Pane } from '$lib/detail';
	import ShopDetail from '../shop/ShopDetail.svelte';
	import type { DetailContext } from '../view';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();
</script>

<ShopDetail {pane} {ctx} />
