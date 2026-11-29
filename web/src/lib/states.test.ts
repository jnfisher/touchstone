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
