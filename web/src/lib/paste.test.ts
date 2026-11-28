import { describe, expect, it, vi } from "vitest";
import { newCharacter } from "./character";
import {
  characterChanges,
  createPasteClient,
  pasteIntoBox,
  PasteError,
  runCharacterPaste,
  VB_YES,
  type CharacterPasteResponse,
  type Prompt,
} from "./paste";

const q = (text: string): Prompt => ({
  kind: "yes_no_cancel",
  text,
  default: 2,
  answer: null,
});

const done = (over: Partial<CharacterPasteResponse> = {}): CharacterPasteResponse => ({
  character: newCharacter("Zed"),
  events: [],
  prompts: [],
  needs_answer: null,
  sim_ac: null,
  sim_dr: null,
  ...over,
});

describe("character prompt loop", () => {
  it("posts again with each answer appended until nothing is asked", async () => {
    const seen: unknown[][] = [];
    const client = {
      character: vi.fn(async (b: { answers: unknown[] }) => {
        seen.push([...b.answers]);
        if (b.answers.length === 0) return done({ needs_answer: q("one?") });
        if (b.answers.length === 1) return done({ needs_answer: q("two?") });
        return done();
      }),
    };
    const asked: string[] = [];
    const res = await runCharacterPaste(
      client,
      { character: newCharacter(), text: "x" },
      async (p) => {
        asked.push(p.text);
        return asked.length === 1 ? VB_YES : 7;
      },
    );
    expect(res?.character.name).toBe("Zed");
    expect(asked).toEqual(["one?", "two?"]);
    expect(seen).toEqual([[], [6], [6, 7]]);
  });

  it("stops when the question is dismissed", async () => {
    const client = { character: vi.fn(async () => done({ needs_answer: q("?") })) };
    const res = await runCharacterPaste(
      client,
      { character: newCharacter(), text: "x" },
      async () => undefined,
    );
    expect(res).toBeUndefined();
    expect(client.character).toHaveBeenCalledTimes(1);
  });

  it("gives up on a server that never stops asking", async () => {
    const client = { character: vi.fn(async () => done({ needs_answer: q("?") })) };
    await expect(
      runCharacterPaste(client, { character: newCharacter(), text: "x" }, async () => 7),
    ).rejects.toBeInstanceOf(PasteError);
  });
});

describe("client", () => {
  it("posts JSON and turns a failure into a PasteError with the server's reason", async () => {
    const fetchFn = vi.fn(async () => new Response("bad paste", { status: 400 }));
    const c = createPasteClient(fetchFn as unknown as typeof fetch);
    await expect(c.character({ character: newCharacter(), text: "x", answers: [] })).rejects.toMatchObject({
      status: 400,
      message: "bad paste",
    });
    const init = (fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.method).toBe("POST");
  });
});

describe("text helpers", () => {
  it("puts the clipboard above existing text unless the box is cleared", () => {
    expect(pasteIntoBox("", "clip", false)).toBe("clip");
    expect(pasteIntoBox("old", "clip", true)).toBe("clip");
    expect(pasteIntoBox("old", "clip", false)).toBe("clip\r\n\r\nold");
  });
});

describe("preview of changes", () => {
  const names = {
    classes: new Map([[2, "Mage"]]),
    races: new Map([[1, "Human"]]),
    items: new Map([[9, "sword"]]),
  };
  it("lists only what differs, with names", () => {
    const before = newCharacter("Old");
    const after = { ...newCharacter("Zed"), class: 2, race: 1, level: 14 };
    after.equipped = [...after.equipped];
    after.equipped[16] = 9;
    after.stats = [10, 0, 0, 0, 0, 0];
    const got = characterChanges(before, after, names);
    expect(got).toEqual(
      expect.arrayContaining([
        { label: "Name", before: "Old", after: "Zed" },
        { label: "Class", before: "(none)", after: "Mage" },
        { label: "Race", before: "(none)", after: "Human" },
        { label: "Level", before: "1", after: "14" },
        { label: "Strength", before: "0", after: "10" },
        { label: "Weapon", before: "(none)", after: "sword" },
      ]),
    );
    expect(got.find((c) => c.label === "Charm")).toBeUndefined();
  });

  it("is empty for the same character", () => {
    const c = newCharacter("A");
    expect(characterChanges(c, { ...c }, names)).toEqual([]);
  });

  it("counts carried and stashed items in the preview", () => {
    const before = newCharacter("A");
    const after = {
      ...before,
      carried: [{ item: 5, qty: 2 }, { item: 9, qty: 1 }],
      stash: [{ item: 7, qty: 4 }],
    };
    const got = characterChanges(before, after, names);
    expect(got).toContainEqual({ label: "Carried items", before: "0", after: "3" });
    expect(got).toContainEqual({ label: "Stashed items", before: "0", after: "4" });
    // the same stacks on both sides are not a change
    const same = characterChanges(after, structuredClone(after), names).map((c) => c.label);
    expect(same).not.toContain("Carried items");
    expect(same).not.toContain("Stashed items");
  });

  it("shows carried items that changed without the count changing", () => {
    const before = { ...newCharacter("A"), carried: [{ item: 5, qty: 1 }], stash: [{ item: 7, qty: 2 }] };
    // one item swapped for another: the count is the same and the weight and abilities are not
    const swapped = { ...before, carried: [{ item: 9, qty: 1 }] };
    expect(characterChanges(before, swapped, names)).toEqual([
      { label: "Carried items", before: "1", after: "1 (different items)" },
    ]);
    // the same items split into other stacks are not a change
    const rewritten = {
      ...before,
      stash: [{ item: 7, qty: 1 }, { item: 7, qty: 1 }],
    };
    expect(characterChanges(before, rewritten, names)).toEqual([]);
  });
});
