// Local helper, not run in CI: screenshots the app shell at 1280, 1440 and 390 px against a running
// `touchstone serve` and fails when the wrong navigation shows for the width, the top bar's controls collide,
// the character picker's panel leaves the screen or the page scrolls sideways.
//   node web/scripts/header-shots.cjs <baseUrl> <outDir>
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert');

const base = process.argv[2] ?? 'http://127.0.0.1:8370';
const out = process.argv[3] ?? '/tmp/U-010b/shots';

/** Left edge, right edge and width of the element with a test id; all zero while it is not displayed. */
const box = (page, id) =>
	page.evaluate((id) => {
		const r = document.querySelector(`[data-testid=${id}]`).getBoundingClientRect();
		return { left: r.left, right: r.right, width: r.width };
	}, id);
const docWidth = (page) => page.evaluate(() => document.documentElement.scrollWidth);

(async () => {
	fs.mkdirSync(out, { recursive: true });
	const browser = await chromium.launch();
	for (const [w, h] of [[1280, 800], [1440, 800], [390, 844]]) {
		// the rail from 1024 px, the bottom bar below it
		const wide = w >= 1024;
		const ctx = await browser.newContext({ viewport: { width: w, height: h } });
		await ctx.addInitScript(() => localStorage.setItem('touchstone.theme', 'dark'));
		const page = await ctx.newPage();
		await page.goto(`${base}/monsters`);
		await page.getByTestId('status-control').waitFor();
		await page.waitForTimeout(500);

		const rail = await box(page, 'rail');
		const bar = await box(page, 'bottom-bar');
		if (wide) {
			assert.ok(rail.width > 0, `${w}px: the rail is not shown`);
			assert.equal(bar.width, 0, `${w}px: the bottom bar shows beside the rail`);
		} else {
			assert.equal(rail.width, 0, `${w}px: the rail shows on a narrow screen`);
			assert.ok(bar.width > 0, `${w}px: the bottom bar is not shown`);
			const picker = await box(page, 'active-picker');
			const status = await box(page, 'status-control');
			assert.ok(picker.right <= status.left, `${w}px: the character picker runs into the status control`);
		}
		assert.ok((await docWidth(page)) <= w, `${w}px: the page scrolls sideways`);

		await page.getByTestId('active-picker-button').click();
		await page.getByTestId('active-picker-panel').waitFor();
		const panel = await box(page, 'active-picker-panel');
		assert.ok(panel.left >= 0 && panel.right <= w, `${w}px: the picker's panel leaves the screen (${panel.left} to ${panel.right})`);
		assert.ok((await docWidth(page)) <= w, `${w}px: the page scrolls sideways with the picker open`);

		await page.screenshot({ path: path.join(out, `shell-${w}.png`) });

		if (w < 768) {
			// a list opens its detail as a bottom sheet, and the page still does not scroll sideways
			await page.keyboard.press('Escape');
			await page.goto(`${base}/weapons`);
			await page.locator('[data-testid=split][data-mode=sheet]').waitFor();
			await page.locator('.ag-center-cols-container .ag-row').first().click();
			await page.getByTestId('detail-sheet').waitFor();
			assert.ok((await docWidth(page)) <= w, `${w}px: the page scrolls sideways with the detail sheet open`);
			await page.screenshot({ path: path.join(out, `sheet-${w}.png`) });
		}
		await ctx.close();
	}
	await browser.close();
})();
