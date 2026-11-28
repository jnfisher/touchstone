import { describe, expect, it } from "vitest";
import { VIEW_KEY, pageTitle, readView, writeView } from "./view";
import { createViewStore, getViewStore } from "./view.svelte";

const memory = (init: Record<string, string> = {}) => {
  const data = { ...init };
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => void (data[k] = v),
  };
};

const off = { name_in_title: false, density: "compact" };

describe("view options", () => {
  it("default off, and ignore damaged storage", () => {
    expect(readView(undefined)).toEqual(off);
    expect(readView(memory())).toEqual(off);
    expect(readView(memory({ [VIEW_KEY]: "{oops" }))).toEqual(off);
    expect(readView(memory({ [VIEW_KEY]: "7" }))).toEqual(off);
    expect(readView(memory({ [VIEW_KEY]: '{"name_in_title":"yes"}' }))).toEqual(
      off,
    );
  });

  it("round-trips through storage", () => {
    const m = memory();
    writeView(m, { name_in_title: true, density: "compact" });
    expect(readView(m)).toEqual({ name_in_title: true, density: "compact" });
  });

  it("density is compact unless stored as comfortable", () => {
    const m = memory();
    writeView(m, { name_in_title: false, density: "comfortable" });
    expect(readView(m).density).toBe("comfortable");
    const stored = (density: unknown) =>
      readView(memory({ [VIEW_KEY]: JSON.stringify({ density }) })).density;
    expect(stored("comfortable")).toBe("comfortable");
    expect(stored("huge")).toBe("compact");
    expect(stored(7)).toBe("compact");
    expect(stored(undefined)).toBe("compact");
    // options stored before density existed
    expect(readView(memory({ [VIEW_KEY]: '{"name_in_title":true}' }))).toEqual({
      name_in_title: true,
      density: "compact",
    });
  });

  it("the store keeps the other option when one changes", () => {
    const m = memory();
    const store = createViewStore(m);
    store.set({ density: "comfortable" });
    store.set({ name_in_title: true });
    expect(store.options).toEqual({
      name_in_title: true,
      density: "comfortable",
    });
    expect(readView(m)).toEqual(store.options);
  });

  it("getViewStore is one shared store", () => {
    expect(getViewStore()).toBe(getViewStore());
    expect(getViewStore().options.density).toBe("compact");
  });

  it("survives storage that throws", () => {
    const boom = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(readView(boom)).toEqual(off);
    expect(() =>
      writeView(boom, { name_in_title: true, density: "compact" }),
    ).not.toThrow();
    const store = createViewStore(boom);
    store.set({ name_in_title: true });
    expect(store.options.name_in_title).toBe(true);
  });

  it("builds the page title", () => {
    const on = { name_in_title: true, density: "compact" } as const;
    expect(pageTitle(on, "Bob")).toBe("Bob - touchstone");
    expect(pageTitle(on, "  ")).toBe("touchstone");
    expect(pageTitle({ ...on, name_in_title: false }, "Bob")).toBe(
      "touchstone",
    );
  });
});
