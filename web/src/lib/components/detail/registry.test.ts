import { describe, expect, it } from 'vitest';
import type { PaneKind } from '$lib/detail';
import { kindLogic } from './registry';

describe('kindLogic', () => {
	it('is empty for a kind with no file', () => {
		expect(kindLogic('nope' as PaneKind)).toEqual({});
	});

	it.each<PaneKind>(['items', 'spells', 'shops', 'classes', 'races', 'monsters'])('%s is an object', (kind) => {
		const logic = kindLogic(kind);
		expect(typeof logic).toBe('object');
		expect(logic).not.toBeNull();
	});
});
