<script lang="ts">
	import { page } from '$app/state';
	import { EmptyState, ErrorState } from '$lib/components/state';
	import { Button } from '$lib/components/ui/button';
	import { PAGE_NOT_FOUND } from '$lib/states';
</script>

{#if page.status === 404}
	<EmptyState pose="stumped" {...PAGE_NOT_FOUND} testid="not-found">
		<Button href="/">Go to Weapons</Button>
	</EmptyState>
{:else}
	<ErrorState error={page.error?.message ?? ''} />
{/if}
