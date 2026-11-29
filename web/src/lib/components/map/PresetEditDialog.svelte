<script lang="ts">
	// frmEditPresets: map, room and caption of one preset, with "Get Current Rooms Stats" filling them from the room shown.
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import { labelCls } from '$lib/components/calc/styles';
	import type { Preset, PresetDraft } from '$lib/map';

	let {
		preset,
		current,
		onsave,
		oncancel
	}: {
		preset: Preset;
		/** The room the map shows, with its name, for the Get button. */
		current: { map: number; room: number; name: string } | undefined;
		onsave: (d: PresetDraft) => void;
		oncancel: () => void;
	} = $props();

	// the dialog is mounted per edit, so the starting values are read once
	/* svelte-ignore state_referenced_locally */
	let name = $state(preset.name);
	/* svelte-ignore state_referenced_locally */
	let map = $state(String(preset.map));
	/* svelte-ignore state_referenced_locally */
	let room = $state(String(preset.room));
</script>

<Dialog.Root open onOpenChange={(o) => !o && oncancel()}>
	<!-- a form: a click that misses the dialog does not throw the typed preset away -->
	<Dialog.Content class="max-w-sm p-4" data-testid="preset-dialog" aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()}>
		<form
			class="flex flex-col gap-3"
			onsubmit={(e) => {
				e.preventDefault();
				onsave({ name, map, room });
			}}
		>
			<Dialog.Title>Editing Preset #{preset.index + 1}</Dialog.Title>
			<div class="flex gap-2">
				<label class="w-24"><span class={labelCls}>Map</span><Input numeric inputmode="numeric" aria-label="Preset map" bind:value={map} /></label>
				<label class="w-24"><span class={labelCls}>Room</span><Input numeric inputmode="numeric" aria-label="Preset room" bind:value={room} /></label>
			</div>
			<label><span class={labelCls}>Caption</span><Input aria-label="Preset caption" bind:value={name} /></label>
			<div class="flex flex-wrap justify-between gap-2">
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={!current}
					data-testid="preset-get"
					onclick={() => {
						if (!current) return;
						map = String(current.map);
						room = String(current.room);
						name = current.name;
					}}>Get Current Rooms Stats</Button
				>
				<span class="flex gap-2">
					<Button type="submit" size="sm" data-testid="preset-ok">OK</Button>
					<Button type="button" variant="outline" size="sm" onclick={oncancel}>Cancel</Button>
				</span>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
