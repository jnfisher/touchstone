// Local helper, not run in CI: dark-theme screenshots of the calculators against a running
// `touchstone serve`.   node web/scripts/calc-shots.cjs [baseUrl] [outDir] [hit|monster-sim]
// With `hit` only the Hit Calculator is shot, in the dark and the light theme; with `monster-sim`
// only the Monster Attack Simulator. With neither, the Exp Calculator and the Hit Calculator.
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');

const base = process.argv[2] ?? 'http://127.0.0.1:8370';
const out = process.argv[3] ?? '/tmp/P4-27a/shots';
const only = process.argv[4];

/** A realistic Hit Calculator case: a thief's backstab against an adult red dragon. */
async function hitShots(browser, theme, errors) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
	await ctx.addInitScript((t) => localStorage.setItem('touchstone.theme', t), theme);
	const page = await ctx.newPage();
	page.on('pageerror', (e) => errors.push(String(e)));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await page.goto(`${base}/weapons`);
	await page.getByTestId('rail-tool-hit').click();
	await page.getByTestId('calc-hit').waitFor();
	await page.getByTestId('hit-stats').waitFor();
	// Pick a real monster through the picker, as a person would.
	await page.getByTestId('hit-monster').click();
	await page.getByTestId('hit-monster').fill('adult red dragon');
	await page.getByRole('option', { name: 'adult red dragon (185)' }).first().click();
	// The character boxes below are typed, so the current character must not be supplying them.
	const toggle = page.getByTestId('use-character-toggle');
	await page.waitForTimeout(500);
	if (await toggle.isEnabled() && (await toggle.getAttribute('aria-checked')) === 'true') await toggle.click();
	await page.getByTestId('hit-char-class').click();
	await page.getByRole('option', { name: 'Thief', exact: true }).click();
	await page.getByTestId('hit-char-stealth').fill('180');
	await page.getByTestId('hit-char-bs-accuracy').fill('40');
	await page.getByTestId('hit-char-agility').fill('90');
	await page.getByTestId('hit-char-accuracy').fill('210');
	await page.getByTestId('hit-type-backstab').click();
	await page.getByTestId('hit-defender-monster').click();
	await page.getByTestId('hit-see-hidden').waitFor();
	await page.waitForTimeout(700);
	console.log(theme, 'hit', await page.getByTestId('hit-stats').innerText().then((t) => t.replace(/\s+/g, ' ')));
	console.log(theme, 'boxes', await Promise.all([0, 1, 2, 3, 5].map((i) => page.getByTestId(`hit-box-${i}`).inputValue())));
	await page.getByTestId('calc-hit').evaluate((el) => el.scrollTo(0, 0));
	await page.screenshot({ path: path.join(out, theme === 'dark' ? 'hit.png' : 'hit-light.png') });
	await ctx.close();
}

/** The Monster Attack Simulator: an adult red dragon against a typed defender (no saved character needed). */
async function simShots(browser, errors) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
	await ctx.addInitScript(() => localStorage.setItem('touchstone.theme', 'dark'));
	const page = await ctx.newPage();
	page.on('pageerror', (e) => errors.push(String(e)));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await page.goto(`${base}/weapons`);
	await page.getByTestId('rail-tool-monster-sim').click();
	await page.getByTestId('calc-monster-sim').waitFor();
	await page.getByTestId('sim-monster').click();
	await page.getByTestId('sim-monster').fill('adult red dragon');
	await page.getByRole('option', { name: 'adult red dragon (185)' }).first().click();
	const toggle = page.getByTestId('use-character-toggle');
	await page.waitForTimeout(500);
	if (await toggle.isEnabled() && (await toggle.getAttribute('aria-checked')) === 'true') await toggle.click();
	await page.getByTestId('sim-ac').fill('60');
	await page.getByTestId('sim-dr').fill('20');
	await page.getByTestId('sim-dodge').fill('40');
	await page.getByTestId('sim-res-fire').fill('25');
	await page.getByTestId('sim-rounds').fill('2000');
	await page.getByTestId('sim-log-rounds').fill('8');
	await page.getByTestId('sim-run').click();
	await page.getByTestId('sim-summary').waitFor();
	console.log('summary', await page.getByTestId('sim-summary').innerText().then((t) => t.replace(/\s+/g, ' ')));
	await page.screenshot({ path: path.join(out, 'monster-sim.png') });
	await ctx.close();
}

(async () => {
	fs.mkdirSync(out, { recursive: true });
	const browser = await chromium.launch();
	const errors = [];
	if (only === 'monster-sim') {
		await simShots(browser, errors);
		await browser.close();
		if (errors.length) {
			console.error(errors.join('\n'));
			process.exit(1);
		}
		return;
	}
	if (only === 'hit') {
		await hitShots(browser, 'dark', errors);
		await hitShots(browser, 'light', errors);
		await browser.close();
		if (errors.length) {
			console.error(errors.join('\n'));
			process.exit(1);
		}
		return;
	}
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
	await ctx.addInitScript(() => localStorage.setItem('touchstone.theme', 'dark'));
	const page = await ctx.newPage();
	page.on('pageerror', (e) => errors.push(String(e)));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	const shot = (name) => page.screenshot({ path: path.join(out, `${name}.png`) });
	// Reach the calculator through the rail, as a person would.
	await page.goto(`${base}/weapons`);
	await page.getByTestId('rail-tool-exp').click();
	await page.getByTestId('calc-exp').waitFor();
	await page.getByTestId('exp-class').click();
	await page.getByRole('option', { name: 'Mage', exact: true }).click();
	await page.getByTestId('exp-race').click();
	await page.getByRole('option', { name: 'Dwarf', exact: true }).click();
	await page.getByTestId('exp-to').fill('120');
	await page.getByTestId('exp-rows').locator('tbody tr').nth(100).waitFor();
	console.log('exp table', await page.getByTestId('exp-table-number').inputValue());
	await shot('exp');
	await hitShots(browser, 'dark', errors);
	await hitShots(browser, 'light', errors);

	await browser.close();
	if (errors.length) {
		console.error(errors.join('\n'));
		process.exit(1);
	}
})();
