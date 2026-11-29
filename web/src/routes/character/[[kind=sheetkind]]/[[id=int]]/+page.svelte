<script lang="ts">
	// `/character`, `/character/sandbox` and `/character/realm/<id>` are one route, so picking another
	// character keeps the list mounted and only the address changes.
	import { page } from '$app/state';
	import CharacterTab from '$lib/components/character/CharacterTab.svelte';
	import { parseSheetPath } from '$lib/characters';

	const shown = $derived(parseSheetPath(page.params.kind, page.params.id));
</script>

<CharacterTab {shown} />
