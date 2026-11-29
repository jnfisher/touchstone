import { describe, expect, it } from 'vitest';
import { TOOLS, TOOL_GROUPS, isTool, legacyCalcPath, toolHref } from './tools';

describe('tools', () => {
	it('lists the five tools, planners first', () => {
		expect(TOOLS.map((t) => t.slug)).toEqual(['weapon-sim', 'gear-plan', 'hit', 'exp', 'monster-sim']);
		const groups = TOOL_GROUPS.map((g) => g.id) as string[];
		for (const t of TOOLS) expect(groups).toContain(t.group);
	});

	it('recognises tool slugs', () => {
		expect(isTool('hit')).toBe(true);
		expect(isTool('coin')).toBe(false);
		expect(isTool('weapons')).toBe(false);
	});

	it('builds tool addresses', () => {
		expect(toolHref('gear-plan')).toBe('/tools/gear-plan');
	});

	it('sends old calculator addresses to the tool or the hub', () => {
		expect(legacyCalcPath('hit')).toBe('/tools/hit');
		for (const name of ['swing', 'coin', 'backstab', '', undefined]) expect(legacyCalcPath(name)).toBe('/tools');
	});
});
