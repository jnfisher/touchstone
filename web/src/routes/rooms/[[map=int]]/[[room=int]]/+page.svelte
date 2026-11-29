<script lang="ts">
	// `/rooms` and `/rooms/<map>/<room>` are one route, so walking from room to room keeps the page (and its
	// map) mounted and only the address changes.
	import { page } from '$app/state';
	import RoomsTab from '$lib/components/RoomsTab.svelte';
	import { parseRecordId } from '$lib/recordurl';

	const map = $derived(parseRecordId(page.params.map));
	const room = $derived(parseRecordId(page.params.room));
</script>

<RoomsTab {map} {room} />
