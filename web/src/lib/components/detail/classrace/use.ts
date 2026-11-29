// "Use for my character": the build endpoint's Equip answer says which of the two numbers the
// character may take (a number with no row is left out); only the record on show is sent.
import { goto } from '$app/navigation';
import { api } from '$lib/api';
import { getCharacterStore } from '$lib/character.svelte';

export async function useForCharacter(cls: number, race: number): Promise<void> {
	const out = await api.builderEquip(cls, race);
	getCharacterStore().edit((d) => {
		if (out.class !== null) d.class = out.class;
		if (out.race !== null) d.race = out.race;
	});
	// The equipment panel is on the Character tab.
	await goto('/character');
}
