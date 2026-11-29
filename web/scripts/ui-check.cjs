#!/usr/bin/env node
// The browser check: every page of the app in four views, a few fixed flows, structural checks and a
// screenshot of each. Run it with tools/ui-check.sh; see docs/testing.md "Browser check (manual)".
//
//   node web/scripts/ui-check.cjs [--base URL] [--out DIR] [--only name,name] [--no-axe]
//
// Exit code: 0 nothing failed, 1 a check failed, 2 the run could not start.
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const PAGES = require('./ui-pages.json');
const KNOWN = require('./ui-check-known.json');

const SEED_NAME = 'UiCheck';
const STRAY_TEXT = /\bundefined\b|\bNaN\b|\[object Object\]/;

function parseArgs(argv) {
	const args = { base: 'http://127.0.0.1:8371', out: path.join(__dirname, 'screenshots', 'ui-check'), only: null, axe: true };
	const value = (i) => (argv[i] === undefined || argv[i].startsWith('--') ? setupError(`${argv[i - 1]} needs a value`) : argv[i]);
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a === '--base') args.base = value(++i);
		else if (a === '--out') args.out = path.resolve(value(++i));
		else if (a === '--only') args.only = value(++i).split(',').filter(Boolean);
		else if (a === '--no-axe') args.axe = false;
		else setupError(`unknown argument ${a}`);
	}
	args.base = args.base.replace(/\/+$/, '');
	return args;
}

function setupError(message) {
	process.stderr.write(`ui-check: setup error: ${message}\n`);
	process.exit(2);
}

// Test ids are reached only through this list, so a typo fails at once instead of waiting out a timeout.
const ALLOWED_IDS = new Set([...PAGES.pages.map((p) => p.wait), ...PAGES.uses.filter((u) => !u.endsWith('-'))]);
const ALLOWED_PREFIXES = PAGES.uses.filter((u) => u.endsWith('-'));

function tid(id) {
	if (!ALLOWED_IDS.has(id) && !ALLOWED_PREFIXES.some((p) => id.startsWith(p))) {
		throw new Error(`test id "${id}" is not in ui-pages.json (a page's wait or an entry of uses)`);
	}
	return `[data-testid="${id}"]`;
}

async function getJson(base, route) {
	const res = await fetch(`${base}${route}`);
	if (!res.ok) throw new Error(`GET ${route}: ${res.status} ${await res.text()}`);
	return res.json();
}

/** A Sandbox character for the flows, saved through the API so they do not depend on a form's controls. */
async function seed(base) {
	const first = async (route) => {
		const body = await getJson(base, route);
		const rows = Array.isArray(body) ? body : (body.rows ?? []);
		const row = rows.find((r) => typeof r.name === 'string' && r.name.trim() !== '');
		if (!row || typeof row.number !== 'number') throw new Error(`${route} has no named row to seed from`);
		return row.number;
	};
	const cls = await first('/api/classes');
	const race = await first('/api/races');
	const res = await fetch(`${base}/api/characters/${SEED_NAME}`, {
		method: 'PUT',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ name: SEED_NAME, class: cls, race, level: 20, stats: [50, 50, 50, 50, 50, 50] })
	});
	if (!res.ok) throw new Error(`PUT /api/characters/${SEED_NAME}: ${res.status} ${await res.text()}`);
}

async function main() {
	const args = parseArgs(process.argv.slice(2));

	let chromium, AxeBuilder;
	try {
		({ chromium } = require('playwright'));
	} catch {
		setupError('playwright is not installed (run tools/ui-check.sh with UI_CHECK_INSTALL=1)');
	}
	if (args.axe) {
		try {
			({ AxeBuilder } = require('@axe-core/playwright'));
		} catch {
			setupError('@axe-core/playwright is not installed (run tools/ui-check.sh with UI_CHECK_INSTALL=1, or pass --no-axe)');
		}
	}

	try {
		const health = await fetch(`${args.base}/api/health`);
		if (!health.ok) throw new Error(`status ${health.status}`);
	} catch (e) {
		setupError(`server at ${args.base} is unreachable: ${e.message}`);
	}
	try {
		await seed(args.base);
	} catch (e) {
		setupError(`seeding the ${SEED_NAME} character failed: ${e.message}`);
	}

	let browser;
	try {
		browser = await chromium.launch();
	} catch (e) {
		setupError(`Chromium could not start: ${e.message}`);
	}

	fs.mkdirSync(args.out, { recursive: true });
	const report = { base: args.base, started: new Date().toISOString(), views: PAGES.views.map((v) => v.name), results: [] };
	const pages = args.only ? PAGES.pages.filter((p) => args.only.includes(p.name)) : PAGES.pages;

	const record = (view, page, check, ok, detail = '') => {
		report.results.push({ view, page, check, ok, known: false, detail });
	};

	/** A fresh page that gathers what went wrong while it lives. */
	async function open(context) {
		const page = await context.newPage();
		const problems = [];
		page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
		page.on('console', (m) => {
			if (m.type() === 'error') problems.push(`console: ${m.text()}`);
		});
		page.on('requestfailed', (r) => {
			// The app cancels a request a newer one replaces (an AbortController); that is not a failure.
			const why = r.failure()?.errorText ?? '';
			if (why !== 'net::ERR_ABORTED') problems.push(`request failed: ${r.url()} ${why}`);
		});
		page.on('response', (r) => {
			if (r.url().includes('/api/') && r.status() >= 500) problems.push(`${r.status()}: ${r.url()}`);
		});
		return { page, problems };
	}

	async function settle(page) {
		await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
	}

	async function structural(view, name, page, problems) {
		record(view.name, name, 'errors', problems.length === 0, problems.join('\n'));
		const sideways = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
		record(view.name, name, 'no-sideways-scroll', sideways.sw <= sideways.iw, `scrollWidth ${sideways.sw}, innerWidth ${sideways.iw}`);
	}

	async function shot(view, name, page) {
		const dir = path.join(args.out, view.name);
		fs.mkdirSync(dir, { recursive: true });
		await page.screenshot({ path: path.join(dir, `${name}.png`) }).catch(() => {});
	}

	async function checkPage(view, spec, context) {
		const { page, problems } = await open(context);
		const wide = view.width >= 1024;
		try {
			await page.goto(args.base + spec.path);
			await page.locator(tid(spec.wait)).first().waitFor({ state: 'visible', timeout: 20000 });
			await settle(page);
			await structural(view, spec.name, page, problems);

			const visible = (id) => page.locator(tid(id)).first().isVisible();
			const top = await visible('top-bar');
			const rail = await visible('rail');
			const bottom = await visible('bottom-bar');
			record(view.name, spec.name, 'shell', top && rail === wide && bottom === !wide, `top-bar ${top}, rail ${rail}, bottom-bar ${bottom}`);

			const text = await page.locator('#main').innerText();
			const stray = text.match(STRAY_TEXT);
			record(view.name, spec.name, 'no-stray-text', !stray, stray ? `"${stray[0]}" in: ${text.slice(Math.max(0, stray.index - 40), stray.index + 40).replace(/\s+/g, ' ')}` : '');

			if (args.axe) {
				const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).exclude('.ag-root').analyze();
				const failing = new Set();
				for (const v of result.violations) {
					const detail = `${v.impact}: ${v.help} (${v.nodes.length} nodes, first ${v.nodes[0]?.target?.join(' ')})`;
					if (v.impact === 'serious' || v.impact === 'critical') {
						failing.add(v.id);
						record(view.name, spec.name, `axe:${v.id}`, false, detail);
					} else {
						record(view.name, spec.name, `axe-note:${v.id}`, true, detail);
					}
				}
				if (failing.size === 0) record(view.name, spec.name, 'axe', true);
			}
		} catch (e) {
			record(view.name, spec.name, 'load', false, e.message.split('\n')[0]);
		}
		await shot(view, spec.name, page);
		await page.close();
	}

	const flows = [];
	for (const slug of ['weapons', 'monsters', 'spells']) {
		flows.push({
			name: `list-detail-${slug}`,
			async run(page, view) {
				await page.goto(`${args.base}/${slug}`);
				await page.locator('.ag-row').first().waitFor({ timeout: 30000 });
				await page.locator('.ag-row').first().locator('.ag-cell').nth(1).click();
				if (view.width >= 1024) {
					const name = page.locator(tid('detail') + ' ' + tid('detail-name')).first();
					await name.waitFor({ timeout: 30000 });
					const before = await name.innerText();
					await page.keyboard.press('ArrowDown');
					await page.waitForFunction(
						([sel, was]) => {
							const el = document.querySelector(sel);
							return el !== null && el.textContent !== null && el.textContent.trim() !== was.trim();
						},
						[tid('detail') + ' ' + tid('detail-name'), before],
						{ timeout: 30000 }
					);
				} else {
					await page.locator(tid('detail-sheet')).first().waitFor({ timeout: 30000 });
				}
			}
		});
	}
	flows.push(
		{
			name: 'record-page',
			desktop: true,
			async run(page) {
				await page.goto(`${args.base}/weapons`);
				await page.locator('.ag-row').first().waitFor({ timeout: 30000 });
				await page.locator('.ag-row').first().locator('.ag-cell').nth(1).click();
				await page.locator(tid('detail')).first().waitFor({ timeout: 30000 });
				await page.locator(tid('action-open')).first().click();
				await page.waitForURL(/\/weapons\/\d+/, { timeout: 30000 });
				await page.locator(tid('detail') + '[data-mode="page"]').first().waitFor({ timeout: 30000 });
			}
		},
		{
			// Ends on the empty state, so the checks that follow a flow run on it.
			name: 'empty-list',
			async run(page) {
				const nothing = `${args.base}/weapons?q=zzzzqq`;
				await page.goto(nothing);
				await page.locator(tid('list-empty')).first().waitFor({ timeout: 30000 });
				await page.locator(tid('list-empty-clear')).first().click();
				await page.locator('.ag-row').first().waitFor({ timeout: 30000 });
				await page.goto(nothing);
				await page.locator(tid('list-empty')).first().waitFor({ timeout: 30000 });
			}
		},
		{
			// The browser fails the list's build itself: "aborted" is the one failure the checks do not count as a
			// problem, and the app still takes it as a failed request.
			name: 'list-retry',
			desktop: true,
			async run(page) {
				const builds = '**/api/evaluate/armour';
				// ErrorState names its button after its own id
				const retry = `${tid('eval-error')} button`;
				const failBuilds = () => page.route(builds, (route) => route.abort('aborted'));
				const failed = () => page.waitForEvent('requestfailed', (r) => r.url().includes('/api/evaluate/armour'));
				await failBuilds();
				await page.goto(`${args.base}/armour`);
				// Try again asks the server again: it fails as long as the browser fails it
				const again = failed();
				await page.locator(retry).first().click({ timeout: 30000 });
				await again;
				await page.locator(retry).first().waitFor({ timeout: 30000 });
				await page.unroute(builds);
				await page.locator(retry).first().click();
				await page.locator('.ag-row').first().waitFor({ timeout: 30000 });
				// a later build that fails keeps the list, with the line and its Try again above it
				await failBuilds();
				const later = failed();
				await page.locator(tid('facet-slot-head')).first().click();
				await later;
				await page.locator(retry).first().waitFor({ timeout: 30000 });
				if (!(await page.locator('.ag-row').first().isVisible())) throw new Error('the list went away when its rebuild failed');
				await page.unroute(builds);
				await page.locator(retry).first().click();
				await page.locator(tid('eval-error')).first().waitFor({ state: 'detached', timeout: 30000 });
			}
		},
		{
			name: 'slot-chip',
			desktop: true,
			async run(page) {
				await page.goto(`${args.base}/armour`);
				await page.locator(tid('facet-slot-head')).first().click();
				await page.waitForURL(/slot=head/, { timeout: 30000 });
			}
		},
		{
			name: 'search',
			desktop: true,
			async run(page) {
				await page.goto(`${args.base}/weapons`);
				await page.locator(tid('top-bar')).first().waitFor({ timeout: 30000 });
				await page.keyboard.press('Control+K');
				await page.locator(tid('search-palette')).first().waitFor({ timeout: 30000 });
				await page.locator(tid('search-input')).first().fill('sword');
				await page.locator(tid('search-results') + ' [role="option"]').first().waitFor({ timeout: 30000 });
				await page.keyboard.press('Escape');
			}
		},
		{
			name: 'sandbox',
			async run(page) {
				await page.goto(`${args.base}/character`);
				await page.locator('.ag-row', { hasText: SEED_NAME }).first().click({ timeout: 30000 });
				await page.locator(tid('sandbox-sheet')).first().waitFor({ timeout: 30000 });
				await page.locator(tid('slot-0')).first().click();
				await page.locator(tid('slot-candidates')).first().waitFor({ timeout: 30000 });
				await page.keyboard.press('Escape');
				await page.locator(tid('sheet-planner') + ' [aria-expanded]').first().click();
				await page.locator(tid('gear-slots')).first().waitFor({ timeout: 30000 });
			}
		},
		{
			name: 'room-map',
			async run(page) {
				await page.goto(`${args.base}/rooms/1/224`);
				await page.locator(tid('room-title')).first().waitFor({ timeout: 30000 });
				await page.locator(tid('map-svg')).first().waitFor({ timeout: 30000 });
			}
		}
	);

	// A misspelt name would otherwise run nothing and pass.
	const names = new Set([...PAGES.pages.map((p) => p.name), ...flows.map((f) => f.name)]);
	const unknown = (args.only ?? []).filter((n) => !names.has(n));
	if (unknown.length > 0) {
		await browser.close();
		setupError(`--only names no page or flow: ${unknown.join(', ')} (known: ${[...names].join(', ')})`);
	}

	for (const view of PAGES.views) {
		const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: 1 });
		await context.addInitScript((theme) => {
			try {
				localStorage.setItem('touchstone.theme', theme);
			} catch {
				// storage can be blocked; the page then keeps its default theme
			}
		}, view.theme);

		for (const spec of pages) await checkPage(view, spec, context);

		if (view.name === 'desktop-dark' || view.name === 'phone-dark') {
			for (const flow of flows) {
				if (args.only && !args.only.includes(flow.name)) continue;
				if (flow.desktop && view.width < 1024) continue;
				const name = `flow-${flow.name}`;
				const { page, problems } = await open(context);
				page.setDefaultTimeout(30000);
				try {
					await flow.run(page, view);
					record(view.name, name, 'flow', true);
					await settle(page);
					await structural(view, name, page, problems);
				} catch (e) {
					record(view.name, name, 'flow', false, e.message.split('\n')[0]);
				}
				await shot(view, name, page);
				await page.close();
			}
		}
		await context.close();
	}
	await browser.close();

	// A known failure is allowed; one that no longer fails must be removed from the list.
	const matches = (entry, r) =>
		(entry.view === '*' || entry.view === r.view) && (entry.page === '*' || entry.page === r.page) && entry.check === r.check;
	const used = new Set();
	for (const r of report.results) {
		if (r.ok) continue;
		const idx = KNOWN.known.findIndex((k) => matches(k, r));
		if (idx >= 0) {
			r.known = true;
			used.add(idx);
		}
	}
	// An entry is stale only if this run could have met it: with --no-axe no axe finding can fail, and with
	// --only just the entries that name a page or flow that ran (one for every page, "*", cannot be judged).
	const ran = new Set(report.results.map((r) => r.page));
	const reachable = (k) => (args.axe || !k.check.startsWith('axe:')) && (!args.only || ran.has(k.page));
	KNOWN.known.forEach((k, i) => {
		if (!used.has(i) && reachable(k)) record(k.view, k.page, 'stale-known', false, `known entry matched nothing that failed: ${k.check} (${k.reason})`);
	});

	fs.writeFileSync(path.join(args.out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
	const failures = report.results.filter((r) => !r.ok && !r.known);
	for (const r of failures) process.stderr.write(`FAIL ${r.view} ${r.page} ${r.check}: ${r.detail.split('\n')[0]}\n`);
	process.stdout.write(`ui-check: ${report.results.length} checks, ${failures.length} failed, ${report.results.filter((r) => r.known).length} known; report in ${path.join(args.out, 'report.json')}\n`);
	process.exit(failures.length === 0 ? 0 : 1);
}

main().catch((e) => setupError(e.stack ?? String(e)));
