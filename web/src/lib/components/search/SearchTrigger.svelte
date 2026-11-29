<script lang="ts">
	import SearchIcon from '@lucide/svelte/icons/search';
	import { Button } from '$lib/components/ui/button';
	import { getSearchStore } from '$lib/search.svelte';

	const store = getSearchStore();
</script>

<Button
	variant="outline"
	data-testid="search-open"
	aria-label="Search"
	aria-keyshortcuts="Control+K"
	class="text-muted-foreground size-8 p-0 sm:h-8 sm:w-full sm:max-w-md sm:justify-start sm:gap-2 sm:px-2.5"
	onclick={() => void store.show()}
>
	<SearchIcon class="size-4" />
	<span class="hidden sm:inline">Search</span>
	<kbd class="num ml-auto hidden text-xs md:inline">Ctrl K</kbd>
</Button>
