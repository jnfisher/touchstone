import { api, type ArtIndexJson } from "./api";
import { artUrl, parseArtIndex } from "./art";

/** The list of items that have an image, read once per page load so no image is requested blindly. */
export function createArtStore(
  client: { artIndex(): Promise<ArtIndexJson> } = api,
) {
  let index = $state.raw<ReadonlyMap<number, number>>(new Map());
  let loaded = $state(false);
  let inflight: Promise<void> | undefined;

  function refresh(): Promise<void> {
    return (inflight ??= client
      .artIndex()
      .then((json) => {
        index = parseArtIndex(json);
      })
      .catch(() => {
        // an older server answers 404: no art, glyphs only
        index = new Map();
      })
      .finally(() => {
        loaded = true;
        inflight = undefined;
      }));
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
    url: (n: number) => artUrl(index, n),
  };
}

export type ArtStore = ReturnType<typeof createArtStore>;

let shared: ArtStore | undefined;

export function getArtStore(): ArtStore {
  return (shared ??= createArtStore());
}
