import { describe, expect, it } from "vitest";
import {
  HEADER_HEIGHT,
  PADS,
  ROW_HEIGHT,
  gridThemeParams,
} from "./theme";
import type { Density } from "../view";
import { MIN_WIDTH } from "./helpers";
// Source text, not the compiled module: vite-plugin-svelte leaves `?raw` requests to Vite.
import wrapper from "./DataGrid.svelte?raw";

const densities: Density[] = ["compact", "comfortable"];
const literalColours = [/#[0-9a-fA-F]{3,8}\b/, /rgba?\(/, /oklch\(/];
// The tokens of app.css the grid may name.
const tokens = [
  "--card",
  "--foreground",
  "--muted-foreground",
  "--border",
  "--muted",
  "--accent",
  "--primary",
  "--input",
];

/** Every string in a nested value. */
function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (typeof v === "object" && v !== null)
    return Object.values(v).flatMap(strings);
  return [];
}

describe("grid theme", () => {
  it("row heights are 28 and 36", () => {
    // docs/ui-overhaul.md, Density
    expect(ROW_HEIGHT).toEqual({ compact: 28, comfortable: 36 });
    expect(gridThemeParams("compact").rowHeight).toBe(28);
    expect(gridThemeParams("comfortable").rowHeight).toBe(36);
    expect(gridThemeParams("compact").headerHeight).toBe(HEADER_HEIGHT.compact);
    expect(gridThemeParams("comfortable").headerHeight).toBe(
      HEADER_HEIGHT.comfortable,
    );
  });

  it("the pads follow the cell padding", () => {
    for (const d of densities) {
      const padding = gridThemeParams(d).cellHorizontalPadding;
      // both paddings and 4 px of slack; the header adds the icon and its gap
      expect(PADS[d].cell).toBe(2 * padding + 4);
      expect(PADS[d].header).toBe(PADS[d].cell + 16);
    }
  });

  it("every colour is a token", () => {
    for (const d of densities) {
      const params = gridThemeParams(d);
      const json = JSON.stringify(params);
      for (const re of literalColours) expect(json).not.toMatch(re);
      const vars = strings(params).filter((s) => s.startsWith("var("));
      expect(vars.length).toBeGreaterThan(0);
      for (const v of vars) {
        const name = /^var\((--[\w-]+)\)$/.exec(v)?.[1];
        expect(tokens, v).toContain(name);
      }
    }
  });

  it("the wrapper hides the header filter button until needed", () => {
    expect(wrapper.length).toBeGreaterThan(0);
    for (const needle of [
      "ag-header-cell-filter-button",
      "ag-header-cell-filtered",
      "getViewStore",
      "tooltipShowDelay",
      "isRightAligned",
      "--font-mono",
    ])
      expect(wrapper).toContain(needle);
    for (const re of literalColours) expect(wrapper).not.toMatch(re);
  });

  it("the grid's narrowest column is the narrowest fitted one", () => {
    // A higher floor in the grid would widen a column fitWidth made narrower, and the width the
    // wrapper reports for the pane would come out short.
    expect(wrapper).toContain(`minWidth: ${MIN_WIDTH}`);
  });

  it("the wrapper fetches the view store outside its derived", () => {
    // State first created inside a derived is not one of its dependencies, so a grid that created
    // the store there would never see the density change.
    expect(wrapper).not.toMatch(/\$derived\([^;]*getViewStore\(/);
    expect(wrapper).toMatch(/\$derived\(view\.options\.density\)/);
  });
});
