<script lang="ts">
	// The large map as a page of the app: `/map?map=&room=&size=&options=`, linked from the room's map on the Rooms
	// page. It carries its own room; walking and clicking redraw it and keep the address in step.
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import MapView from '$lib/components/map/MapView.svelte';
	import { optionsParam, parseMapPage, type MapOptionsState, type MapSize, type RoomRef } from '$lib/map';

	const given = untrack(() => parseMapPage(page.url.search));
	let start = $state<RoomRef | undefined>(given.at);
	let size: MapSize | undefined;
	let options: MapOptionsState | undefined;

	function sync() {
		if (!start || !size || !options) return;
		const p = new URLSearchParams({ map: String(start.map), room: String(start.room), size });
		const list = optionsParam(options);
		if (list) p.set('options', list);
		try {
			history.replaceState(history.state, '', `?${p}`);
		} catch {
			// the address just stays as opened
		}
	}
</script>

<svelte:head><title>touchstone map</title></svelte:head>

<!-- the shell's <main> does not scroll, so the page scrolls itself -->
<div class="mx-auto flex h-full max-w-[1100px] flex-col gap-2 overflow-auto" data-testid="map-page">
	{#if !start}
		<p class="text-muted-foreground text-sm" data-testid="map-page-missing">Open the large map from a room, or add ?map=1&amp;room=224 to the address.</p>
	{/if}
	<!-- shrink-0: a map taller than the page scrolls the page; left to shrink, its grid row gives way and the drawing overlaps what is under it -->
	<div class="shrink-0">
		<MapView
			{start}
			variant="window"
			initial={{ size: given.size, options: given.options }}
			onNavigate={(at) => {
				start = at;
				sync();
			}}
			onChange={(s, o) => {
				size = s;
				options = o;
				sync();
			}}
		/>
	</div>
</div>
