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

  it("reads the index again when a listed picture will not load, once for each address", async () => {
    const client = {
      artIndex: vi.fn(async () => ({
        items: [[7, 100]] as [number, number][],
      })),
    };
    const store = createArtStore(client);
    await store.ensure();
    const first = store.index;
    // the file was replaced since: the new read lists its new version
    client.artIndex.mockResolvedValue({ items: [[7, 200]] });
    await store.stale("/api/art/items/7?v=100");
    expect(client.artIndex).toHaveBeenCalledTimes(2);
    expect(store.index).not.toBe(first);
    expect(store.url(7)).toBe("/api/art/items/7?v=200");
    // a picture that fails again under the same address is not asked about a second time
    await store.stale("/api/art/items/7?v=100");
    expect(client.artIndex).toHaveBeenCalledTimes(2);
    await store.stale("/api/art/items/7?v=200");
    expect(client.artIndex).toHaveBeenCalledTimes(3);
  });

  it("keeps the index when that read fails", async () => {
    const client = {
      artIndex: vi.fn(async () => ({
        items: [
          [7, 100],
          [8, 1],
        ] as [number, number][],
      })),
    };
    const store = createArtStore(client);
    await store.ensure();
    const first = store.index;
    client.artIndex.mockRejectedValue(new Error("offline"));
    await expect(
      store.stale("/api/art/items/7?v=100"),
    ).resolves.toBeUndefined();
    // the same index: the failure stands for item 7, and item 8 keeps its picture
    expect(store.index).toBe(first);
    expect(store.url(8)).toBe("/api/art/items/8?v=1");
  });
});
