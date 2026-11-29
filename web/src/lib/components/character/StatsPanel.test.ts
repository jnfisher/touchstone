import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { newCharacter } from '$lib/character';
import type { CharacterStore } from '$lib/character.svelte';
import StatsPanel from './StatsPanel.svelte';

const store = (evaluated?: unknown) => ({ doc: newCharacter('x'), evaluated, edit: () => {} }) as unknown as CharacterStore;
const cells = (body: string, id: string) => body.match(new RegExp(`data-testid="${id}-\\d"`, 'g')) ?? [];

describe('StatsPanel', () => {
	// The grid places its cells in order: a stat with a cell missing would push every later number one column over.
	it('gives every stat its total and cost cells before anything is calculated', () => {
		const body = render(StatsPanel, { props: { store: store() } }).body;
		expect(cells(body, 'char-stat')).toHaveLength(6);
		expect(cells(body, 'char-stat-value')).toHaveLength(6);
		expect(cells(body, 'char-stat-cp')).toHaveLength(6);
	});

	it('shows each total with its bonus and each cost with its unit, for the layout without a CP heading', () => {
		const ev = {
			stat_labels: ['Strength:', 'Intellect:', 'Willpower:', 'Agility:', 'Health:', 'Charm:'],
			stat_values: [150, 140, 130, 120, 110, 100],
			stat_bonus: [10, 0, -5, 0, 0, 0],
			cps: { stat_costs: [1810, 1410, 1010, 610, 360, 210], total_cost: 5410, used: null, exp_kind: 'none' }
		};
		const text = render(StatsPanel, { props: { store: store(ev) } })
			.body.replace(/<!--.*?-->/g, '')
			.replace(/<[^>]+>/g, ' ')
			.replace(/\s+/g, ' ');
		expect(text).toContain('Strength: 150 (+10) CP 1810');
		expect(text).toContain('Willpower: 130 (-5) CP 1010');
		expect(text).toContain('Charm: 100 CP 210');
		// the long heading that wrapped is the hint now, not the heading
		expect(text).toContain('Base Total CP');
		expect(text).not.toContain('With bless and gear');
	});
});
