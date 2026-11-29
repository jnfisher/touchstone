// The geometry of the touchstone mark and of Basil, the assayer's pebble. It lives apart from the
// components so that the standalone icon files, which cannot import it, can be tested against it.

export const VIEW_BOX = '0 0 64 64';

export const STONE_PATH =
	'M30 7C46 5 59 17 58 33C57 48 46 58 31 58C16 58 6 47 6 32C6 18 15 9 30 7Z';
export const STREAK_PATH = 'M14 30L33 13';

export const POSES = ['assaying', 'dozing', 'stumped', 'working'] as const;
export type Pose = (typeof POSES)[number];

export type Paint = 'stone' | 'edge' | 'streak' | 'eye';

export const BRAND: Record<Paint, string> = {
	stone: 'var(--brand-stone)',
	edge: 'var(--brand-stone-edge)',
	streak: 'var(--brand-streak)',
	eye: 'var(--brand-eye)'
};

// A file the browser loads on its own (favicon, app icon, manifest) cannot read the page's CSS
// variables, so those files carry the dark values of the same tokens; `ground` is the dark page.
export const BRAND_HEX = {
	stone: '#232b31',
	edge: '#55626a',
	streak: '#e3b341',
	eye: '#e6eaec',
	ground: '#14181b'
} as const;

export type Part =
	| {
			tag: 'circle';
			cx: number;
			cy: number;
			r: number;
			fill?: Paint;
			stroke?: Paint;
			width?: number;
	  }
	| { tag: 'path'; d: string; stroke: Paint; width: number };

/** cx, cy, rx, ry. Drawn before the stone, so only the toes show under it. */
export const FEET: [number, number, number, number][] = [
	[22, 58.5, 6.5, 3.5],
	[41, 58.5, 6.5, 3.5]
];

const LOUPE_RAISED: Part[] = [
	{ tag: 'circle', cx: 41, cy: 38, r: 7.5, stroke: 'streak', width: 2.5 },
	{ tag: 'path', d: 'M46.5 43.5L53 50', stroke: 'streak', width: 3.5 }
];
const LOUPE_LOWERED: Part = { tag: 'circle', cx: 50, cy: 51, r: 5, stroke: 'streak', width: 2.5 };

/** The face and the loupe of each pose, in drawing order over the stone. */
export const POSE_PARTS: Record<Pose, Part[]> = {
	assaying: [
		{ tag: 'circle', cx: 25, cy: 38, r: 3.2, fill: 'eye' },
		{ tag: 'circle', cx: 41, cy: 38, r: 3.2, fill: 'eye' },
		...LOUPE_RAISED
	],
	dozing: [
		{ tag: 'path', d: 'M21.5 38q3.5 3 7 0M37.5 38q3.5 3 7 0', stroke: 'eye', width: 2.2 },
		LOUPE_LOWERED
	],
	stumped: [
		{ tag: 'circle', cx: 25, cy: 39, r: 3.2, fill: 'eye' },
		{ tag: 'circle', cx: 41, cy: 39, r: 3.2, fill: 'eye' },
		{ tag: 'path', d: 'M20.5 32.5L28 30.5M45.5 32.5L38 30.5', stroke: 'eye', width: 2 },
		{ tag: 'path', d: 'M29.5 48h7', stroke: 'eye', width: 2 },
		LOUPE_LOWERED
	],
	working: [
		{ tag: 'path', d: 'M21.5 38.5q3.5 -3 7 0', stroke: 'eye', width: 2.2 },
		{ tag: 'circle', cx: 41, cy: 38, r: 3.2, fill: 'eye' },
		...LOUPE_RAISED
	]
};

/**
 * Below this many pixels the painted Basil turns to mush, so smaller sizes keep the hand-drawn SVG above (the
 * search palette's 20 px icon); the mark, favicon and app icon stay SVG at every size.
 */
export const PAINTING_MIN_PX = 32;
