import { describe, expect, it } from 'vitest';
import { article, buildFailed, listEmpty, loadFailed, notFound, pickOne } from './states';

describe('state wording', () => {
	it('chooses a or an by the first letter', () => {
		expect(article('item')).toBe('an');
		expect(article('weapon')).toBe('a');
	});

	it('words an empty list by whether a filter is on', () => {
		expect(listEmpty('weapons', true)).toEqual({
			title: 'No weapons match',
			text: 'Remove a filter or clear the search.'
		});
		expect(listEmpty('weapons', false)).toEqual({ title: 'No weapons', text: 'This database has none.' });
	});

	it('asks for a pick', () => {
		expect(pickOne('item').text).toBe('Pick an item to see its details.');
		expect(pickOne('monster')).toEqual({ title: 'Nothing selected', text: 'Pick a monster to see its details.' });
	});

	it('words failures and unknown records', () => {
		expect(loadFailed('the details')).toBe('Could not load the details.');
		expect(buildFailed('weapons')).toBe('Could not build weapons.');
		expect(notFound('weapon', '12')).toEqual({ title: 'No weapon 12', text: 'It is not in this database.' });
	});
});

const lists = import.meta.glob<string>(
	[
		'/src/lib/components/ExplorerView.svelte',
		'/src/lib/components/chests/ChestsTab.svelte',
		'/src/lib/components/character/CharacterTab.svelte',
		'/src/lib/grid/DataGrid.svelte'
	],
	{ query: '?raw', import: 'default', eager: true }
);
const source = (name: string) => Object.entries(lists).find(([p]) => p.endsWith(name))?.[1] ?? '';

describe('lists with no rows', () => {
	// The web tests have no DOM to mount AG Grid in, so the wiring is read from the source; the browser check's
	// `empty-list` flow is where the state is drawn and its button pressed.
	it('draw the empty state with a Clear filters button in place of the grid overlay', () => {
		expect(source('DataGrid.svelte')).toMatch(/suppressOverlays:[^\n]*'noRows'[^\n]*'noMatchingRows'/);
		for (const page of ['ExplorerView.svelte', 'ChestsTab.svelte', 'CharacterTab.svelte']) {
			const text = source(page);
			expect(text, page).toContain('listEmpty(');
			expect(text, page).toContain('data-testid="list-empty-clear"');
		}
	});
	it("give the explorer's first load a retry", () => {
		expect(source('ExplorerView.svelte')).toContain('onretry={() => void load()}');
	});
});
