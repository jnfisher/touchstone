<script lang="ts">
	import type { Pane } from '$lib/detail';
	import ClassDetail from '../classrace/ClassDetail.svelte';
	import type { DetailContext } from '../view';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();
</script>

<ClassDetail {pane} {ctx} />
