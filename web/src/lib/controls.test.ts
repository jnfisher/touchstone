import { describe, expect, it } from 'vitest';
import { LEGACY_CONTROL_FILES } from './controls-legacy';

// Source text, not compiled modules: vite-plugin-svelte leaves `?raw` requests to Vite.
const raw = import.meta.glob<string>('/src/**/*.{svelte,ts}', {
	query: '?raw',
	import: 'default',
	eager: true
});

const UI = '/src/lib/components/ui/';
const SELF = ['/src/lib/controls.test.ts', '/src/lib/controls-legacy.ts'];
const legacy = new Set(LEGACY_CONTROL_FILES);

/** Every source the lint reads, path to text with markup comments removed (a comment may name an element). */
const sources = Object.entries(raw)
	.filter(([path]) => !path.endsWith('.test.ts') && !path.startsWith(UI) && !SELF.includes(path))
	.map(([path, text]): [string, string] => [path, text.replace(/<!--[\s\S]*?-->/g, '')])
	.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

const RAW_CONTROL = /<(input|select|textarea|button)[\s>/]/;
// The one class every hand-written text box, select and tick box carries.
const CONTROL_CLASS = 'border-input';

describe('shared controls', () => {
	it('no raw controls outside ui/', () => {
		expect(sources.length).toBeGreaterThan(0);
		const offenders = sources
			.filter(([path, text]) => path.endsWith('.svelte') && !legacy.has(path) && RAW_CONTROL.test(text))
			.map(([path]) => path);
		expect(
			offenders,
			`use the components in $lib/components/ui instead of a raw control in:\n${offenders.join('\n')}`
		).toEqual([]);
	});

	it('no hand-written control classes outside ui/', () => {
		expect(sources.length).toBeGreaterThan(0);
		const offenders = sources
			.filter(([path, text]) => !legacy.has(path) && text.includes(CONTROL_CLASS))
			.map(([path]) => path);
		expect(
			offenders,
			`use the components in $lib/components/ui instead of \`${CONTROL_CLASS}\` in:\n${offenders.join('\n')}`
		).toEqual([]);
	});

	it('the shared controls exist', () => {
		const indexes = Object.keys(import.meta.glob('/src/lib/components/ui/*/index.ts'));
		const missing = [
			'button',
			'input',
			'textarea',
			'checkbox',
			'switch',
			'radio-group',
			'select',
			'badge',
			'chip',
			'skeleton'
		].filter((name) => !indexes.includes(`${UI}${name}/index.ts`));
		expect(missing, `no index.ts under ${UI} for: ${missing.join(', ')}`).toEqual([]);
	});
});
