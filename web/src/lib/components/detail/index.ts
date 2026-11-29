// The detail parts for hosts. registry.ts is left out on purpose: only DetailView and tests load
// the kinds, so a kind's logic module can import from here without a cycle.
export * from './view';
export * from './links';
export { default as DetailView } from './DetailView.svelte';
export { default as DetailHeader } from './DetailHeader.svelte';
export { default as DetailActions } from './DetailActions.svelte';
export { default as StatTiles } from './StatTiles.svelte';
export { default as DetailSection } from './DetailSection.svelte';
export { default as FactTable } from './FactTable.svelte';
export { default as ChipList } from './ChipList.svelte';
export { default as RequirementList } from './RequirementList.svelte';
export { default as CompareTable } from './CompareTable.svelte';
export { default as SourcesTable } from './SourcesTable.svelte';
export { default as RecordLink } from './RecordLink.svelte';
export { default as LinesTable } from './LinesTable.svelte';
export { default as GenericBody } from './GenericBody.svelte';
export { default as RecordView } from './RecordView.svelte';
