import { describe, expect, it } from 'vitest';

const UI = '/src/lib/components/ui/';

// Source text, not compiled modules: vite-plugin-svelte leaves `?raw` requests to Vite.
const components = import.meta.glob<string>('/src/lib/components/ui/**/*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
});

// A colour that does not come from a theme token: Tailwind's black and white, a hex value, rgb().
const RAW_COLOURS = [
	/\b(bg|text|border|ring|fill|stroke)-(black|white)\b/,
	/#[0-9a-fA-F]{6}\b/,
	/rgba?\(/
];

describe('overlay controls', () => {
	it('the overlay controls exist', () => {
		const indexes = Object.keys(import.meta.glob('/src/lib/components/ui/*/index.ts'));
		const missing = ['popover', 'sheet', 'sonner', 'command'].filter(
			(name) => !indexes.includes(`${UI}${name}/index.ts`)
		);
		expect(missing, `no index.ts under ${UI} for: ${missing.join(', ')}`).toEqual([]);
	});

	it('ui/ uses theme tokens only', () => {
		const files = Object.entries(components);
		expect(files.length).toBeGreaterThan(0);
		const offenders = files
			.filter(([, text]) => RAW_COLOURS.some((pattern) => pattern.test(text)))
			.map(([path]) => path)
			.sort();
		expect(offenders, `a colour outside the theme tokens in:\n${offenders.join('\n')}`).toEqual([]);
	});
});
