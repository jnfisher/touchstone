import { describe, expect, it } from "vitest";
import {
  artUrl,
  glyphFor,
  GLYPHS,
  kindOfFacts,
  parseArtIndex,
  slotKind,
  type ArtKind,
} from "./art";
import { SAMPLE_ARMOUR_PANE, SAMPLE_WEAPON_PANE } from "./detail.samples";

const raw = import.meta.glob<string>(
  [
    "/src/lib/components/ItemArt.svelte",
    "/src/lib/components/detail/DetailView.svelte",
    "/src/lib/components/ItemHover.svelte",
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
    expect(g[0]).toBe("shield");
    expect(g[4]).toBe(g[13]);
    expect(g[14]).toBe(g[17]);
    expect(g[2]).toBe("crown");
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
    expect(glyphFor(slotKind(16))).toBe("sword");
    expect(glyphFor(slotKind(6))).toBe(glyphFor(slotKind(7)));
    expect(glyphFor(slotKind(9))).toBe(glyphFor(slotKind(10)));
    expect(slotKind(20)).toBeUndefined();
    expect(slotKind(-1)).toBeUndefined();
  });
});

describe("facts", () => {
  it("reads the kind from the pane facts", () => {
    const weaponGlyph = glyphFor(kindOfFacts(SAMPLE_WEAPON_PANE.item));
    expect(["hammer", "gavel", "sword", "swords"]).toContain(weaponGlyph);
    const armourKind = kindOfFacts(SAMPLE_ARMOUR_PANE.item);
    expect(armourKind?.item_type).toBe(0);
    expect(glyphFor(armourKind)).not.toBe("box");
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
});

describe("wiring", () => {
  it("ItemArt lazy-loads a decorative image and imports an icon per glyph", () => {
    const text = src("ItemArt.svelte");
    expect(text).toContain('loading="lazy"');
    expect(text).toContain('alt=""');
    for (const g of GLYPHS)
      expect(text).toContain(`@lucide/svelte/icons/${g}'`);
  });

  it("the detail view and the popover show ItemArt", () => {
    expect(src("DetailView.svelte")).toContain("<ItemArt");
    expect(src("ItemHover.svelte")).toContain("<ItemArt");
  });
});
