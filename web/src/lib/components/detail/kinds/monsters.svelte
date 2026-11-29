<script lang="ts">
	import type { Pane } from '$lib/detail';
	import { MonsterDetail } from '../monster';
	import type { DetailContext } from '../view';

	let { pane, ctx }: { pane: Pane; ctx: DetailContext } = $props();
</script>

<MonsterDetail {pane} {ctx} />
