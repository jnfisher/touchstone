import { describe, expect, it } from "vitest";
import {
  isUserSelection,
  clampWidth,
  MIN_WIDTH,
  findNext,
  fitWidth,
  keyOpensRow,
  isRightAligned,
  loadWidths,
  saveWidths,
  toTsv,
} from "./helpers";
import { PADS } from "./theme";

const measure = (s: string) => s.length * 7;

describe("fitWidth", () => {
  it("fits the widest value, not just the header", () => {
    // 9 characters at 7 px, plus the compact cell pad of grid/theme.ts
    expect(fitWidth("Exp", ["1", "3,000,000"], measure)).toBe(63 + 20);
    expect(fitWidth("Exp", ["1", "3,000,000"], measure, PADS.comfortable)).toBe(
      63 + 28,
    );
  });
  it("leaves room for the sort arrow on long headers", () => {
    expect(fitWidth("Lair Name", ["a"], measure)).toBe(63 + 36);
  });
  it("is capped and has a floor", () => {
    expect(fitWidth("x", ["y".repeat(500)], measure)).toBe(420);
    expect(fitWidth("", [], () => 0)).toBe(40);
    expect(MIN_WIDTH).toBe(40);
  });
  it("samples big columns but still sees the first row", () => {
    const vals = Array.from({ length: 50000 }, (_, i) =>
      i === 0 ? "123456789" : "1",
    );
    expect(fitWidth("a", vals, measure)).toBe(63 + 20);
  });
  it("knows a right-aligned column by its type", () => {
    expect(isRightAligned("rightAligned")).toBe(true);
    expect(isRightAligned(["x", "rightAligned"])).toBe(true);
    expect(isRightAligned(undefined)).toBe(false);
    expect(isRightAligned("x")).toBe(false);
    expect(isRightAligned([])).toBe(false);
  });
  it("measures the header in its own face when given one", () => {
    const narrow = (s: string) => s.length * 5;
    // 9 x 5 + 36 for the header against 3 x 7 + 20 for the value
    expect(fitWidth("Lair Name", ["abc"], measure, PADS.compact, narrow)).toBe(
      81,
    );
  });
});

describe("clampWidth", () => {
  it("keeps a fitted width inside the column's limits", () => {
    // AG Grid applies no width of a batch when one is under a column's minWidth: a narrow header
    // ("AC") over empty cells fits to less than the vs worn column's 64 px minimum.
    expect(clampWidth(55, 64, null)).toBe(64);
    expect(clampWidth(500, 40, 420)).toBe(420);
    expect(clampWidth(100, 40, 420)).toBe(100);
    expect(clampWidth(100, null, undefined)).toBe(100);
  });
  it("lets the minimum win when the limits cross", () => {
    expect(clampWidth(10, 80, 60)).toBe(80);
  });
});

describe("widths storage", () => {
  it("round-trips per section and survives junk", () => {
    const m = new Map<string, string>();
    const st = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
    };
    saveWidths(st, "monsters", { name: 200 });
    expect(loadWidths(st, "monsters")).toEqual({ name: 200 });
    expect(loadWidths(st, "weapons")).toEqual({});
    m.set("touchstone.grid.widths.bad", '{"a":"x","b":-1,"c":5}');
    expect(loadWidths(st, "bad")).toEqual({ c: 5 });
    m.set("touchstone.grid.widths.bad", "not json");
    expect(loadWidths(st, "bad")).toEqual({});
    expect(loadWidths(undefined, "x")).toEqual({});
  });
});

describe("toTsv", () => {
  it("joins headers and rows with tabs and flattens embedded separators", () => {
    expect(
      toTsv(
        ["Name", "Exp"],
        [
          ["Sword", "3,000"],
          ["A\tB\nC", "1"],
        ],
      ),
    ).toBe("Name\tExp\r\nSword\t3,000\r\nA B C\t1");
  });
});

describe("findNext", () => {
  const names = ["Axe", "Bow", "Broad sword", "Club", "Bat"];
  it("finds a prefix match from a start index and wraps", () => {
    expect(findNext(names, "b", 0)).toBe(1);
    expect(findNext(names, "b", 2)).toBe(2);
    expect(findNext(names, "b", 3)).toBe(4);
    expect(findNext(names, "b", 5)).toBe(1);
    expect(findNext(names, "BR", 0)).toBe(2);
  });
  it("returns -1 for no match or empty query", () => {
    expect(findNext(names, "z", 0)).toBe(-1);
    expect(findNext(names, "", 0)).toBe(-1);
    expect(findNext([], "a", 0)).toBe(-1);
  });
});

describe("keyOpensRow", () => {
  it("Enter and Space open the row on a phone only", () => {
    expect(keyOpensRow("Enter", true)).toBe(true);
    expect(keyOpensRow(" ", true)).toBe(true);
    expect(keyOpensRow("a", true)).toBe(false);
    expect(keyOpensRow("Enter", false)).toBe(false);
    expect(keyOpensRow(" ", false)).toBe(false);
  });
});

describe("selection source", () => {
  it("passes on a click or key and not what new rows or the page did", () => {
    expect(isUserSelection("rowClicked")).toBe(true);
    expect(isUserSelection("spaceKey")).toBe(true);
    expect(isUserSelection("api")).toBe(false);
    expect(isUserSelection("rowDataChanged")).toBe(false);
    expect(isUserSelection("gridInitializing")).toBe(false);
  });
});
