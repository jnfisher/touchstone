<script lang="ts">
	// A record's own page (`/weapons/12`): the view the list shows beside the row, at an address that can be
	// bookmarked and shared. The router keeps this component when only the address changes, so everything
	// here follows `page.params` instead of being read once.
	import { page } from '$app/state';
	import { RecordView } from '$lib/components/detail';
	import { EmptyState } from '$lib/components/state';
	import { Button } from '$lib/components/ui/button';
	import { hasRecordPage, listPath, parseRecordId } from '$lib/recordurl';
	import { SECTIONS } from '$lib/sections';
	import { notFound, RECORD_NOUN } from '$lib/states';

	const section = $derived(SECTIONS.find((s) => s.slug === page.params.section));
	const slug = $derived(section && hasRecordPage(section.slug) ? section.slug : undefined);
	const number = $derived(parseRecordId(page.params.id));
</script>

<div data-testid="record-page" class="mx-auto flex h-full max-w-3xl min-h-0 flex-col gap-2">
	{#if section}
		<div class="flex items-center">
			<!-- Character and Compare have no row to land on: their link is the page itself -->
			<Button variant="link" size="sm" class="px-0" href={listPath(section.slug, slug ? number : undefined)} data-testid="record-list-link">
				Show in {section.label}
			</Button>
		</div>
	{/if}
	{#if !slug || number === undefined}
		<EmptyState
			pose="stumped"
			{...notFound(RECORD_NOUN[page.params.section ?? ''] ?? `${page.params.section} record`, page.params.id ?? '')}
			testid="not-found"
		/>
	{:else}
		<div class="min-h-0 flex-1 overflow-auto">
			<RecordView {slug} {number} mode="page" />
		</div>
	{/if}
</div>
