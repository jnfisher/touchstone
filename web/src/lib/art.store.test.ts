import { describe, expect, it, vi } from "vitest";
import { createArtStore } from "./art.svelte";

describe("the art store", () => {
  it("shares one request and reads the index once", async () => {
    const client = {
      artIndex: vi.fn(async () => ({
        items: [[7, 100]] as [number, number][],
      })),
    };
    const store = createArtStore(client);
    await Promise.all([store.ensure(), store.ensure(), store.ensure()]);
    expect(client.artIndex).toHaveBeenCalledTimes(1);
    expect(store.loaded).toBe(true);
    expect(store.url(7)).toBe("/api/art/items/7?v=100");
    await store.ensure();
    expect(client.artIndex).toHaveBeenCalledTimes(1);
  });

  it("refresh picks up a changed version", async () => {
    const client = {
      artIndex: vi.fn(async () => ({
        items: [[7, 100]] as [number, number][],
      })),
    };
    const store = createArtStore(client);
    await store.ensure();
    client.artIndex.mockResolvedValue({ items: [[7, 200]] });
    await store.refresh();
    expect(client.artIndex).toHaveBeenCalledTimes(2);
    expect(store.url(7)).toBe("/api/art/items/7?v=200");
  });

  it("treats a failure as an empty index", async () => {
    const client = {
      artIndex: vi.fn(async () => Promise.reject(new Error("404"))),
    };
    const store = createArtStore(client);
    await expect(store.ensure()).resolves.toBeUndefined();
    expect(store.loaded).toBe(true);
    expect(store.index.size).toBe(0);
    expect(store.url(7)).toBeUndefined();
  });
});
