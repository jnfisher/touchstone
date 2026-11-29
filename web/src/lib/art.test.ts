import { describe, expect, it, vi } from "vitest";
import { render } from "svelte/server";
import { api } from "./api";
import {
  artToShow,
  artUrl,
  glyphFor,
  GLYPHS,
  kindOfFacts,
  parseArtIndex,
  slotKind,
  type ArtKind,
} from "./art";
import { getArtStore } from "./art.svelte";
import { EQUIP_SLOTS, WEAPON_SLOT } from "./character";
import SlotGrid from "./components/character/SlotGrid.svelte";
import { SAMPLE_ARMOUR_PANE, SAMPLE_WEAPON_PANE } from "./detail.samples";
import { wornType } from "./enums";

const raw = import.meta.glob<string>(
  [
    "/src/lib/components/ItemArt.svelte",
    "/src/lib/components/detail/DetailView.svelte",
    "/src/lib/components/ItemHover.svelte",
    "/src/lib/components/character/SlotGrid.svelte",
  ],
  { query: "?raw", import: "default", eager: true },
);
const src = (name: string) =>
  Object.entries(raw).find(([p]) => p.endsWith(name))?.[1] ?? "";

const weapon = (weapon_type: number): ArtKind => ({
  item_type: 1,
  weapon_type,
  worn: 0,
});
const armour = (worn: number): ArtKind => ({
  item_type: 0,
  weapon_type: -1,
  worn,
});
const other = (item_type: number): ArtKind => ({
  item_type,
  weapon_type: -1,
  worn: 0,
});

describe("glyphs", () => {
  it("picks a weapon glyph by weapon type", () => {
    expect([0, 1, 2, 3, 99].map((t) => glyphFor(weapon(t)))).toEqual([
      "hammer",
      "gavel",
      "sword",
      "swords",
      "sword",
    ]);
  });

  it("picks an armour glyph by worn code", () => {
    const g = Array.from({ length: 20 }, (_, w) => glyphFor(armour(w)));
    expect(g).toEqual([
      "shield",
      "sparkles",
      "crown",
      "hand",
      "gem",
      "footprints",
      "biceps-flexed",
      "backpack",
      "ribbon",
      "columns-2",
      "link",
      "shirt",
      "shield",
      "gem",
      "watch",
      "ear",
      "sparkles",
      "watch",
      "glasses",
      "venetian-mask",
    ]);
    expect(glyphFor(armour(99))).toBe("shield");
  });

  it("picks a glyph by item type and falls back to a box", () => {
    expect(
      [2, 3, 4, 5, 6, 7, 8, 9, 10, 99].map((t) => glyphFor(other(t))),
    ).toEqual([
      "target",
      "signpost",
      "apple",
      "flask-round",
      "flame",
      "key-round",
      "package",
      "scroll",
      "sparkles",
      "box",
    ]);
    expect(glyphFor(undefined)).toBe("box");
  });

  it("only returns glyphs ItemArt has an icon for", () => {
    const kinds = [
      ...[0, 1, 2, 3, 99].map(weapon),
      ...Array.from({ length: 20 }, (_, w) => armour(w)),
      ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 99].map(other),
    ];
    for (const k of kinds) expect(GLYPHS).toContain(glyphFor(k));
  });
});

describe("slots", () => {
  it("gives every equipment slot a kind with its own glyph", () => {
    for (let s = 0; s < 20; s++) expect(glyphFor(slotKind(s))).not.toBe("box");
    expect(slotKind(1.5)).toBeUndefined();
  });

  it("names each slot's worn code as the slot is labelled", () => {
    expect(EQUIP_SLOTS).toHaveLength(20);
    for (const { index, label } of EQUIP_SLOTS) {
      const kind = slotKind(index);
      if (index === WEAPON_SLOT) {
        expect(kind).toEqual({ item_type: 1, weapon_type: -1, worn: 0 });
        continue;
      }
      expect(kind?.item_type).toBe(0);
      // "Wrist 2", "Finger 1": the two slots of a pair wear the same kind of item
      expect(wornType(kind?.worn ?? -1)).toBe(label.replace(/ \d$/, ""));
    }
    expect(glyphFor(slotKind(16))).toBe("sword");
    expect(glyphFor(slotKind(6))).toBe(glyphFor(slotKind(7)));
    expect(glyphFor(slotKind(9))).toBe(glyphFor(slotKind(10)));
    expect(slotKind(20)).toBeUndefined();
    expect(slotKind(-1)).toBeUndefined();
  });
});

describe("facts", () => {
  it("reads the kind from the pane facts", () => {
    // the sample weapon is 1H Sharp (weapon type 2); the sample helm is worn on the head (2)
    const weaponKind = kindOfFacts(SAMPLE_WEAPON_PANE.item);
    expect(weaponKind).toEqual({ item_type: 1, weapon_type: 2, worn: 0 });
    expect(glyphFor(weaponKind)).toBe("sword");
    const armourKind = kindOfFacts(SAMPLE_ARMOUR_PANE.item);
    expect(armourKind).toEqual({ item_type: 0, weapon_type: -1, worn: 2 });
    expect(glyphFor(armourKind)).toBe("crown");
    expect(kindOfFacts(undefined)).toBeUndefined();
  });
});

describe("index", () => {
  it("parses the pairs and skips malformed ones", () => {
    expect(
      parseArtIndex({
        items: [
          [7, 100],
          [12, 200],
        ],
      }).size,
    ).toBe(2);
    expect(parseArtIndex(null).size).toBe(0);
    expect(parseArtIndex({}).size).toBe(0);
    expect(parseArtIndex({ items: "x" }).size).toBe(0);
    expect(
      parseArtIndex({ items: [[7], ["a", 1], [0, 5], [1.5, 5], [9, 300]] })
        .size,
    ).toBe(1);
  });

  it("builds a versioned path only for a listed item", () => {
    const index = parseArtIndex({ items: [[7, 100]] });
    expect(artUrl(index, 7)).toBe("/api/art/items/7?v=100");
    expect(artUrl(index, 8)).toBeUndefined();
  });

  it("forgets a picture that failed once the index is read again", () => {
    const index = parseArtIndex({ items: [[7, 100]] });
    const failed = { url: "/api/art/items/7?v=100", index };
    expect(artToShow(index, 7, failed)).toBeUndefined();
    // another item is not held back by this one's failure
    expect(artToShow(parseArtIndex({ items: [[8, 1]] }), 8, failed)).toBe("/api/art/items/8?v=1");
    // the same file listed again by a fresh read, and a new version of it
    expect(artToShow(parseArtIndex({ items: [[7, 100]] }), 7, failed)).toBe("/api/art/items/7?v=100");
    expect(artToShow(index, 7, undefined)).toBe("/api/art/items/7?v=100");
  });
});

describe("wiring", () => {
  it("ItemArt lazy-loads a decorative image and imports an icon per glyph", () => {
    const text = src("ItemArt.svelte");
    expect(text).toContain('loading="lazy"');
    expect(text).toContain('alt=""');
    for (const g of GLYPHS)
      expect(text).toContain(`@lucide/svelte/icons/${g}'`);
  });

  it("ItemArt zooms on click when asked: a labelled button, a dialog with a close X", () => {
    const text = src("ItemArt.svelte");
    expect(text).toContain("zoom = false");
    expect(text).toContain('data-testid="item-art-zoom"');
    expect(text).toContain("cursor-zoom-in");
    expect(text).toContain("<Dialog.Root bind:open={zoomed}>");
    expect(text).toContain("<Dialog.Title");
    expect(text).toContain('data-testid="item-art-close"');
    expect(text).toContain('aria-label="Close"');
  });

  it("only the detail view zooms: the slot grid's art is inside a button, the popover closes on leave", () => {
    expect(src("DetailView.svelte")).toMatch(/<ItemArt[^>]*\bzoom\b[^>]*name=\{header\.name\}/);
    expect(src("SlotGrid.svelte")).not.toMatch(/<ItemArt[^>]*\bzoom\b/);
    expect(src("ItemHover.svelte")).not.toMatch(/<ItemArt[^>]*\bzoom\b/);
  });

  it("the detail view and the popover show ItemArt", () => {
    expect(src("DetailView.svelte")).toContain("<ItemArt");
    expect(src("ItemHover.svelte")).toContain("<ItemArt");
  });

  it("the slot grid shows art for every slot", () => {
    const text = src("SlotGrid.svelte");
    expect(text).toContain("<ItemArt");
    expect(text).toContain("slotKind(");
    expect(text).toContain('data-slot="slot-art"');
    expect(text).toContain('size="sm"');
  });
});

describe("the slot grid", () => {
  it("gives each tile the worn item's image, else its slot's glyph", async () => {
    // item 77 has an image and item 12 has none
    const index = vi
      .spyOn(api, "artIndex")
      .mockResolvedValue({ items: [[77, 5]] });
    await getArtStore().refresh();
    index.mockRestore();

    const slots = EQUIP_SLOTS.map(({ index }) => ({
      item: index === 3 ? 77 : index === WEAPON_SLOT ? 12 : 0,
      name: index === 3 ? "Pack" : index === WEAPON_SLOT ? "Blade" : "",
    }));
    const { body } = render(SlotGrid, {
      props: { slots, doc: undefined, editable: false },
    });
    // one piece of markup for each tile, from its test id to the next tile's
    const tiles = new Map(
      body
        .split(/(?=data-testid="slot-\d+")/)
        .slice(1)
        .map((t) => [Number(/slot-(\d+)/.exec(t)?.[1]), t] as const),
    );
    expect(tiles.size).toBe(20);
    for (const { index } of EQUIP_SLOTS) {
      const tile = tiles.get(index) ?? "";
      const at = `slot ${index}`;
      expect(tile.match(/data-testid="item-art"/g), at).toHaveLength(1);
      expect(tile, at).toContain('data-slot="slot-art"');
      if (index === 3) {
        expect(tile).toContain('data-art="image"');
        expect(tile).toContain('src="/api/art/items/77?v=5"');
        continue;
      }
      expect(tile, at).toContain(`data-glyph="${glyphFor(slotKind(index))}"`);
    }
    // a worn item without an image: the tile still names it, under the slot's glyph
    expect(tiles.get(WEAPON_SLOT)).toContain('data-item="12"');
    expect(tiles.get(WEAPON_SLOT)).toContain('data-glyph="sword"');
  });
});
