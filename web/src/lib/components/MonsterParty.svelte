<script lang="ts">
	// MME's lair/party frame: the boxes a by-lair list is worked out for, and a fill from realm characters.
	// The boxes stay in the monsters store (per browser), not in the list's address.
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import * as Popover from '$lib/components/ui/popover';
	import CharacterDropdown from './calc/CharacterDropdown.svelte';
	import { getMonsterFilterStore } from '$lib/monsters.svelte';
	import { getRealmStore } from '$lib/realm.svelte';
	import { fullName, realmClient } from '$lib/realm';
	import { PARTY_MAX, partyFromRealm } from '$lib/partyrealm';
	import { DEFAULT_PARTY, type PartyBoxes } from '$lib/monsters';

	let { ondamage }: { ondamage?: (damage: number) => void } = $props();

	const store = getMonsterFilterStore();
	const party = $derived(store.controls.party);

	// A party from the realm: up to six characters, averaged into the boxes below by the same code as a paste.
	const realm = getRealmStore();
	let picked = $state<number[]>([]);
	let partyBusy = $state(false);
	let partyNote = $state<string>();
	async function fillParty() {
		partyBusy = true;
		partyNote = undefined;
		try {
			const members = realm.characters.filter((r) => picked.includes(r.id));
			const picks = await Promise.all(members.map(async (summary) => ({ summary, doc: await realmClient.input(summary.id) })));
			const r = await partyFromRealm(picks);
			if (r.boxes) {
				// The party's damage is the list's own filter now, kept in its address; written into the store it would
				// be overwritten by the next change in the bar.
				store.applyParty(r.boxes, undefined, members.map(fullName));
				const n = Number.parseInt(r.damage ?? '', 10);
				if (Number.isFinite(n) && String(n) === r.damage?.trim()) ondamage?.(n);
				partyNote = `Party boxes filled from ${members.length} characters.`;
			} else partyNote = r.note;
		} catch (e) {
			partyNote = e instanceof Error ? e.message : String(e);
		} finally {
			partyBusy = false;
		}
	}

	const BOXES: { key: keyof PartyBoxes; label: string }[] = [
		{ key: 'size', label: 'Party size' },
		{ key: 'ac', label: 'Average armour class' },
		{ key: 'dr', label: 'Average damage resistance' },
		{ key: 'mr', label: 'Average magic resistance' },
		{ key: 'dodge', label: 'Average dodge' },
		{ key: 'hp', label: 'Average hit points' },
		{ key: 'anti_magic', label: 'Anti-magic members' },
		{ key: 'rest_hp', label: 'Hit points per rest tick' },
		{ key: 'accuracy', label: 'Average accuracy' },
		{ key: 'swings', label: 'Average swings' },
		{ key: 'damage_out_physical', label: 'Physical damage per round' },
		{ key: 'damage_out_magic', label: 'Magic damage per round' }
	];
	// The damage boxes start at MME's "no limit", which the page shows as blank.
	const BLANK_DEFAULT = new Set<keyof PartyBoxes>(['damage_out_physical', 'damage_out_magic']);

	function shown(key: keyof PartyBoxes): string {
		return BLANK_DEFAULT.has(key) && party[key] === DEFAULT_PARTY[key] ? '' : party[key];
	}
	function typed(key: keyof PartyBoxes, text: string) {
		const value = BLANK_DEFAULT.has(key) && text.trim() === '' ? DEFAULT_PARTY[key] : text;
		store.setParty({ [key]: value });
	}
</script>

<Popover.Root>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="outline" size="sm" data-testid="mf-party-open">
				Party{store.partyNames.length ? ` (${store.partyNames.length})` : ''}
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content data-testid="mf-party" align="start" class="w-80">
		<div class="-m-1 grid max-h-[70dvh] gap-2 overflow-y-auto p-1">
			{#if realm.available}
				<div class="flex flex-wrap items-center gap-2">
					<CharacterDropdown
						characters={realm.characters}
						selected={picked}
						multiple
						max={PARTY_MAX}
						label="From the realm ({picked.length})"
						testid="party-realm"
						onpick={(ids) => (picked = ids)}
					/>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={!picked.length || partyBusy}
						onclick={() => void fillParty()}
						data-testid="party-realm-fill"
					>
						Fill party
					</Button>
				</div>
				{#if partyNote}<span class="text-xs text-muted-foreground" data-testid="party-realm-note">{partyNote}</span>{/if}
			{/if}
			{#each BOXES as b (b.key)}
				<label class="flex items-center justify-between gap-3 text-sm">
					<span>{b.label}</span>
					<!-- decimal, not numeric: the averages have a decimal place (a fill writes swings as "2.5") -->
					<Input
						numeric
						inputmode="decimal"
						class="w-24"
						maxlength={6}
						placeholder={BLANK_DEFAULT.has(b.key) ? 'no limit' : undefined}
						value={shown(b.key)}
						oninput={(e) => typed(b.key, e.currentTarget.value)}
						data-testid="mf-party-{b.key}"
					/>
				</label>
			{/each}
		</div>
	</Popover.Content>
</Popover.Root>
