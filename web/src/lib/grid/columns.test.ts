import { describe, expect, it } from "vitest";
import type { ColumnSpec } from "../explorers";
import { toColDefs } from "./columns";

interface Row {
  name: string;
  level: number;
  rank: number;
}

const cols: ColumnSpec<Row>[] = [
  { id: "name", header: "Name", get: (r) => r.name },
  { id: "level", header: "Level", get: (r) => r.level, numeric: true },
  {
    id: "rank",
    header: "Rank",
    get: (r) => String(r.rank),
    sortKey: (r) => r.rank,
  },
];

describe("explorer column mapping", () => {
  const defs = toColDefs(cols, { col: "level", dir: "desc" });

  it("right-aligns numeric columns through the column type alone", () => {
    expect(defs[1].type).toBe("rightAligned");
    expect(defs[1].filter).toBe("agNumberColumnFilter");
    // a cellClass here would replace the alignment class the type sets
    expect(defs[1].cellClass).toBeUndefined();
    expect(defs[0].type).toBeUndefined();
    expect(defs[0].filter).toBeUndefined();
  });

  it("orders rows by the sort key", () => {
    const cmp = defs[2].comparator as unknown as (
      a: unknown,
      b: unknown,
      na: { data: Row },
      nb: { data: Row },
    ) => number;
    const low = { data: { name: "a", level: 1, rank: 2 } };
    const high = { data: { name: "b", level: 1, rank: 10 } };
    // as text "10" sorts before "2"; the key orders them as numbers
    expect(cmp("2", "10", low, high)).toBeLessThan(0);
    expect(cmp("10", "2", high, low)).toBeGreaterThan(0);
    expect(defs[0].comparator).toBeUndefined();
  });

  it("marks the sorted column", () => {
    expect(defs[1].sort).toBe("desc");
    expect(defs[0].sort).toBeUndefined();
    expect(toColDefs(cols).every((d) => d.sort === undefined)).toBe(true);
  });
});
