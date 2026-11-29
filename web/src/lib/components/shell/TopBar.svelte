<script lang="ts">
	// What the top bar holds, left to right. The landmark itself is written in the layout.
	import { Mark } from '$lib/components/brand';
	import ActivePicker from '$lib/components/character/ActivePicker.svelte';
	import StatusControl from './StatusControl.svelte';
</script>

<!-- the rail carries the wordmark from 1024 px -->
<a href="/" class="lg:hidden" aria-label="touchstone, home"><Mark size={24} /></a>
<!-- the search field's place; empty, it still pushes the picker and the status control to the right end -->
<div class="min-w-0 flex-1" data-testid="top-search"></div>
<ActivePicker />
<StatusControl />
