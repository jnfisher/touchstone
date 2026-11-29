// The five tools as data: the hub, the rail and the frame's header all read this list, so a tool can never be
// in one and missing from another.
export const TOOLS = [
	{
		slug: 'weapon-sim',
		label: 'Weapon Simulator',
		group: 'plan',
		blurb: 'Ranks the weapons a character could wield by simulated damage a round against a target.'
	},
	{
		slug: 'gear-plan',
		label: 'Gear Planner',
		group: 'plan',
		blurb: 'Fills each worn slot with the gear that does most for a goal, and says where to get it.'
	},
	{
		slug: 'hit',
		label: 'Hit Calculator',
		group: 'calculate',
		blurb: 'The chance one side hits the other: a character, a monster, or numbers you type.'
	},
	{
		slug: 'exp',
		label: 'Exp Calculator',
		group: 'calculate',
		blurb: 'The experience each level needs for a class and race.'
	},
	{
		slug: 'monster-sim',
		label: 'Monster Attack Simulator',
		group: 'calculate',
		blurb: "Runs a monster's attacks against a defender for many rounds and totals the damage."
	}
] as const;

export const TOOL_GROUPS = [
	{ id: 'plan', label: 'Plan' },
	{ id: 'calculate', label: 'Calculate' }
] as const;

export type ToolSlug = (typeof TOOLS)[number]['slug'];

export function isTool(s: string): s is ToolSlug {
	return TOOLS.some((t) => t.slug === s);
}

export function toolFor(slug: ToolSlug) {
	return TOOLS.find((t) => t.slug === slug)!;
}

export function toolHref(slug: ToolSlug): string {
	return `/tools/${slug}`;
}

/** Where an old calculator address (calc/<name>) goes: the tool, or the hub for a name that is no tool (coin, swing, backstab). */
export function legacyCalcPath(name: string | undefined): string {
	return name !== undefined && isTool(name) ? toolHref(name) : '/tools';
}
