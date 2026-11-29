// Local smoke test, not run in CI: opens every explorer list from the rail against a running
// `touchstone serve` and checks the grid is populated, a record selects, and the arrow keys move the selection.
//   node web/scripts/smoke.cjs [baseUrl]   (default http://127.0.0.1:8370)
const { chromium } = require('playwright');

const base = process.argv[2] ?? 'http://127.0.0.1:8370';
// Rooms is not here: its list is empty until a search is made.
const tabs = ['weapons', 'armour', 'spells', 'monsters', 'shops', 'items', 'races', 'classes'];

async function main() {
	const browser = await chromium.launch();
	const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
	const errors = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

	// Reaching each page through the rail also checks its links.
	await page.goto(`${base}/weapons`);
	let failed = false;
	for (const [i, tab] of tabs.entries()) {
		if (i > 0) await page.getByTestId(`rail-${tab}`).click();
		// the pathname alone: the address gains `?sel=` once a row is clicked
		await page.waitForURL((u) => u.pathname === `/${tab}`);
		await page.waitForSelector('.ag-row', { timeout: 20000 });
		const rendered = await page.locator('.ag-row').count();
		const count = (await page.getByTestId('count').innerText()).trim();
		const total = Number(count.split(' of ')[1].replace(/,/g, ''));
		const headers = await page.locator('.ag-header-cell-text').allInnerTexts();

		await page.locator('.ag-row').first().locator('.ag-cell').nth(1).click();
		await page.getByTestId('detail').waitFor();
		const first = await page.getByTestId('detail').locator('h3').first().innerText();
		await page.keyboard.press('ArrowDown');
		await page.waitForFunction((t) => document.querySelector('[data-testid=detail] h3')?.textContent !== t, first);
		const second = await page.getByTestId('detail').locator('h3').first().innerText();

		const ok = rendered > 0 && total > 0 && first !== second;
		if (!ok) failed = true;
		console.log(`${ok ? 'ok  ' : 'FAIL'} ${tab.padEnd(8)} ${count.padEnd(16)} rendered=${rendered} "${first}" -> "${second}" [${headers.join(' | ')}]`);
	}
	// The selected row is in the address, so a reload comes back to it.
	await page.goto(`${base}/weapons`);
	await page.waitForSelector('.ag-row', { timeout: 20000 });
	await page.locator('.ag-row').first().locator('.ag-cell').nth(1).click();
	await page.waitForURL((u) => u.searchParams.has('sel'));
	await page.reload();
	await page.waitForSelector('.ag-row-selected', { timeout: 20000 });
	console.log('ok   selection restored from the address');

	if (errors.length) {
		failed = true;
		console.log('console errors:', errors);
	}
	await browser.close();
	process.exit(failed ? 1 : 0);
}
main().catch((e) => {
	console.error(e);
	process.exit(1);
});
