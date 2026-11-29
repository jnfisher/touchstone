import { api, type ArtIndexJson } from "./api";
import { artUrl, parseArtIndex } from "./art";

/**
 * The list of items that have an image, read once per page load so no image is requested blindly, and once more
 * for each listed picture that will not load.
 */
export function createArtStore(
  client: { artIndex(): Promise<ArtIndexJson> } = api,
) {
  let index = $state.raw<ReadonlyMap<number, number>>(new Map());
  let loaded = $state(false);
  let inflight: Promise<void> | undefined;
  // The addresses whose failure has had its read: one each, or a file the server lists but cannot serve (or one
  // that is no picture) would be asked about for ever.
  const reread = new Set<string>();

  function read(unanswered: () => void): Promise<void> {
    return (inflight ??= client
      .artIndex()
      .then((json) => {
        index = parseArtIndex(json);
      })
      .catch(unanswered)
      .finally(() => {
        loaded = true;
        inflight = undefined;
      }));
  }

  function refresh(): Promise<void> {
    return read(() => {
      // an older server answers 404: no art, glyphs only
      index = new Map();
    });
  }

  return {
    get index() {
      return index;
    },
    get loaded() {
      return loaded;
    },
    ensure: () => (loaded ? Promise.resolve() : refresh()),
    refresh,
    /**
     * A picture the index lists would not load, so the index is out of date (the file was removed or replaced
     * since): it is read again. A read that fails keeps the index, since the other pictures it lists may be fine.
     */
    stale(url: string): Promise<void> {
      if (reread.has(url)) return Promise.resolve();
      reread.add(url);
      return read(() => {});
    },
    url: (n: number) => artUrl(index, n),
  };
}

export type ArtStore = ReturnType<typeof createArtStore>;

let shared: ArtStore | undefined;

export function getArtStore(): ArtStore {
  return (shared ??= createArtStore());
}
