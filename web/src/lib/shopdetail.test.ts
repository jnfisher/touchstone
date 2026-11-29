import { describe, expect, it } from 'vitest';
import type { ShopPrices } from './api';
import { kindLogic } from './components/detail/registry';
import { SAMPLE_SHOP_PANE, SAMPLE_TRAINER_PANE } from './detail.samples';
import { characterCharm, clampCharm, effectiveCharm, shopTiles, stockRows, trainingRows } from './shopdetail';

const prices: ShopPrices = {
	shop: 9301,
	name: 'Example Smithy',
	shop_type: 1,
	min_lvl: 0,
	max_lvl: 0,
	markup: 150,
	class_rest: 91,
	charm: 50,
	buy_note: 'Retail Value',
	sell_note: '',
	training: false,
	items: [
		{
			slot: 0,
			item: 9001,
			name: 'Test Blade',
			max: 5,
			regen: '50% for 1 per 1h30m',
			copper_buy: 3750,
			buy: '37 gold, 5 silver',
			buy_short: '37g 5s',
			copper_sell: 1000,
			sell: '10 gold',
			sell_short: '10 gold'
		}
	],
	levels: [{ level: 3, copper: 60, cost: '60 Copper' }]
};

describe('shop detail', () => {
	it('clampCharm', () => {
		expect(clampCharm(-1)).toBe(0);
		expect(clampCharm(3.7)).toBe(3);
		expect(clampCharm(1000)).toBe(999);
		expect(clampCharm(NaN)).toBe(0);
	});

	it("takes the character's Charm when none is typed", () => {
		expect(characterCharm({ stat_values: [0, 0, 0, 0, 0, 73.6] })).toBe(74);
		expect(characterCharm(undefined)).toBe(0);
		expect(effectiveCharm(undefined, 74)).toBe(74);
		expect(effectiveCharm(0, 74)).toBe(0);
	});

	it('builds the tiles of a shop and of a trainer', () => {
		expect(shopTiles(SAMPLE_SHOP_PANE.shop!).map((t) => t.id)).toEqual(['levels', 'markup', 'stock', 'class']);
		expect(shopTiles(SAMPLE_TRAINER_PANE.shop!).map((t) => t.id)).toEqual(['levels', 'markup', 'training']);
	});

	it('rows carry both prices', () => {
		const [r] = stockRows(prices);
		expect(r).toEqual({
			item: 9001,
			name: 'Test Blade',
			max: '5',
			regen: '50% for 1 per 1h30m',
			buy: '37g 5s',
			buyFull: '37 gold, 5 silver',
			sell: '10 gold',
			sellFull: ''
		});
	});

	it('a price with no short text is its full wording alone', () => {
		// the server's short text is empty for an item that costs nothing or has no value
		const free = { ...prices.items[0], buy: 'Free', buy_short: '', sell: '(no value)', sell_short: '' };
		const [r] = stockRows({ ...prices, items: [free] });
		expect([r.buy, r.buyFull, r.sell, r.sellFull]).toEqual(['Free', '', '(no value)', '']);
	});

	it('training rows', () => {
		expect(trainingRows(prices)).toEqual([{ level: '3', cost: '60 Copper' }]);
	});

	it('registers the kind', () => {
		const logic = kindLogic('shops');
		expect(logic.tiles).toBeTypeOf('function');
		expect(logic.sourcesHeading).toBe('Where it is');
	});
});
