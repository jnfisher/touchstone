import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Component } from 'svelte';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Checkbox } from './components/ui/checkbox';
import { Chip } from './components/ui/chip';
import { Input } from './components/ui/input';
import { RadioGroup } from './components/ui/radio-group';
import { SimpleSelect } from './components/ui/select';
import { Skeleton } from './components/ui/skeleton';
import { Switch } from './components/ui/switch';
import { Textarea } from './components/ui/textarea';

// Each control has its own props type; the cases below pass them as plain records.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyComponent = Component<any>;

// Vitest runs in Node with no DOM, so what the props do is checked on the server-rendered markup.
function html(component: AnyComponent, props: Record<string, unknown> = {}): string {
	return render(component, { props }).body;
}

/** The opening tag that carries `data-testid="probe"`. */
function probe(markup: string): string {
	const tag = /<[a-z]+\b[^>]*\bdata-testid="probe"[^>]*>/.exec(markup);
	if (!tag) throw new Error(`no element took the data-testid in: ${markup}`);
	return tag[0];
}

const options = [
	{ value: '1', label: 'One' },
	{ value: '2', label: 'Two' }
];

describe('shared form controls', () => {
	it("a caller's attributes land on the interactive element", () => {
		const cases: [string, AnyComponent, string, Record<string, unknown>][] = [
			['input', Input, 'input', {}],
			['textarea', Textarea, 'textarea', {}],
			['checkbox', Checkbox, 'button', {}],
			['switch', Switch, 'button', {}],
			['radio-group', RadioGroup, 'div', {}],
			['select-trigger', SimpleSelect, 'button', { options }],
			['badge', Badge, 'span', {}],
			['chip', Chip, 'button', {}],
			['chip-label', Chip, 'button', { onremove: () => {} }],
			['skeleton', Skeleton, 'div', {}]
		];
		for (const [slot, component, element, props] of cases) {
			const tag = probe(
				html(component, { ...props, 'data-testid': 'probe', 'aria-label': 'Probe', class: 'probe-class' })
			);
			expect(tag.startsWith(`<${element} `), slot).toBe(true);
			expect(tag, slot).toContain(`data-slot="${slot}"`);
			expect(tag, slot).toContain('aria-label="Probe"');
			// The removable chip's `class` styles the pill around the label button, like the plain chip's.
			if (slot !== 'chip-label') expect(tag, slot).toMatch(/class="[^"]*\bprobe-class\b/);
		}
	});

	it('input: numeric uses the number class, and a caller width replaces the default', () => {
		expect(probe(html(Input, { 'data-testid': 'probe' }))).not.toMatch(/\bnum\b/);
		const tag = probe(html(Input, { 'data-testid': 'probe', numeric: true, class: 'w-20', value: '42' }));
		expect(tag).toMatch(/class="[^"]*\bnum\b/);
		expect(tag).toContain('w-20');
		expect(tag).not.toContain('w-full');
		expect(tag).toContain('value="42"');
	});

	it('checkbox, switch: the state is on the element the styles read', () => {
		expect(probe(html(Checkbox, { 'data-testid': 'probe' }))).toContain('data-state="unchecked"');
		const checked = html(Checkbox, { 'data-testid': 'probe', checked: true });
		expect(probe(checked)).toContain('data-state="checked"');
		expect(checked).toContain('lucide-check');
		const mixed = html(Checkbox, { 'data-testid': 'probe', checked: true, indeterminate: true });
		expect(probe(mixed)).toContain('data-state="indeterminate"');
		expect(mixed).toContain('lucide-minus');
		expect(mixed).not.toContain('lucide-check');
		const on = html(Switch, { 'data-testid': 'probe', checked: true });
		expect(probe(on)).toContain('data-state="checked"');
		expect(on).toMatch(/<span[^>]*data-slot="switch-thumb"[^>]*data-state="checked"/);
	});

	it('simple select: the trigger shows the chosen label, else the placeholder', () => {
		const chosen = html(SimpleSelect, { options, value: '2', size: 'sm', 'data-testid': 'probe' });
		expect(probe(chosen)).toContain('data-size="sm"');
		expect(chosen).toMatch(/<span data-slot="select-value" class="[^"]*">Two<\/span>/);
		expect(chosen).not.toContain('text-muted-foreground min-w-0');
		const none = html(SimpleSelect, { options, placeholder: 'Any', 'data-testid': 'probe' });
		expect(none).toMatch(/<span data-slot="select-value" class="text-muted-foreground[^"]*">Any<\/span>/);
		// The attribute, not the `disabled:` classes every trigger carries.
		const DISABLED = /\sdisabled(=""|[\s>])/;
		expect(probe(html(SimpleSelect, { options, disabled: true, 'data-testid': 'probe' }))).toMatch(DISABLED);
		expect(probe(none)).not.toMatch(DISABLED);
	});

	it('badge: a link when it has an href, and one class set per variant', () => {
		expect(probe(html(Badge, { 'data-testid': 'probe', href: '/items/1' }))).toMatch(
			/^<a [^>]*href="\/items\/1"/
		);
		const classes = ['default', 'outline', 'streak', 'positive', 'destructive', 'info', 'warning'].map(
			(variant) => /class="([^"]*)"/.exec(probe(html(Badge, { 'data-testid': 'probe', variant })))?.[1]
		);
		expect(new Set(classes).size).toBe(7);
		expect(classes[2]).toContain('text-primary');
		expect(classes[5]).toContain('text-info');
	});

	it('chip: a toggle with a count, or a pill with its own remove button', () => {
		const toggle = html(Chip, { 'data-testid': 'probe', pressed: true, count: 12 });
		expect(probe(toggle)).toContain('aria-pressed="true"');
		expect(toggle).toMatch(/<span data-slot="chip-count" class="[^"]*\bnum\b[^"]*">12<\/span>/);
		expect(toggle).not.toContain('chip-remove');
		// Neither pressed nor a count: not announced as a toggle, and no empty count.
		const plain = html(Chip, { 'data-testid': 'probe' });
		expect(probe(plain)).not.toContain('aria-pressed');
		expect(plain).not.toContain('chip-count');
		expect(html(Chip, { count: 0 })).toMatch(/data-slot="chip-count"[^>]*>0</);

		const pill = html(Chip, { 'data-testid': 'probe', onremove: () => {}, class: 'probe-class' });
		expect(pill).toMatch(/^(<!--[^>]*-->)*<span data-slot="chip" class="[^"]*\bprobe-class\b/);
		expect(pill).toMatch(/<button type="button" data-slot="chip-remove" aria-label="Remove"/);
		expect(html(Chip, { onremove: () => {}, removeLabel: 'Remove Usable by' })).toContain(
			'aria-label="Remove Usable by"'
		);
		// The remove button is beside the label button, not inside it.
		expect(pill.match(/<button\b/g)).toHaveLength(2);
		expect(pill).toMatch(/<\/button>\s*(<!--[^>]*-->\s*)*<button type="button" data-slot="chip-remove"/);
	});

	it('button: a link is the record-link colour, not the streak', () => {
		const tag = probe(html(Button, { 'data-testid': 'probe', variant: 'link' }));
		expect(tag).toContain('text-info');
		expect(tag).not.toContain('text-primary');
	});
});
