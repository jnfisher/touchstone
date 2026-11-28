// The Paste Character dialog (frmPasteChar): the wire types of `/api/paste/character`, the prompt
// loop that answers the server's questions one round trip at a time, and the preview of what a
// paste changes. Nothing game-related is computed here.
import type { CharacterDoc } from "./character";

type FetchFn = typeof fetch;

// ---------- wire types (snake_case, as `bin/touchstone/src/paste.rs`) ----------

/** A button (`vbYes` 6, `vbNo` 7, `vbCancel` 2) or the text of an input box ("" is Cancel). */
export type Answer = number | string;

export const VB_YES = 6;
export const VB_NO = 7;
export const VB_CANCEL = 2;

export type PromptKind = "info" | "yes_no" | "yes_no_cancel" | "input";

export interface Prompt {
  kind: PromptKind;
  text: string;
  default: Answer;
  answer: Answer | null;
}

export type PasteEvent =
  | { kind: "message"; text: string }
  | { kind: "save"; prompt: boolean; file: string }
  | { kind: "clear_character" }
  | { kind: "handled_error"; source: string; number: number };

export interface CharacterPasteRequest {
  character: CharacterDoc;
  text: string;
  answers: Answer[];
  char_loaded?: boolean;
  unequip_missing?: boolean;
  hold?: boolean[];
  only_in_game?: boolean;
  second_wrist?: boolean;
}

export interface CharacterPasteResponse {
  character: CharacterDoc;
  events: PasteEvent[];
  prompts: Prompt[];
  needs_answer: Prompt | null;
  sim_ac: number | null;
  sim_dr: number | null;
}

// ---------- client ----------

export class PasteError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function createPasteClient(fetchFn: FetchFn = (...a) => fetch(...a)) {
  async function post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetchFn(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const reason = (await res.text().catch(() => "")).trim();
      throw new PasteError(res.status, reason || `HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }
  return {
    character: (b: CharacterPasteRequest) =>
      post<CharacterPasteResponse>("/api/paste/character", b),
  };
}

export type PasteClient = ReturnType<typeof createPasteClient>;
export const pasteClient = createPasteClient();

// ---------- the prompt loop ----------

/** Shows a question and resolves to the reply, or `undefined` when the dialog was closed. */
export type AskFn = (p: Prompt) => Promise<Answer | undefined>;

/** MME asks a handful of questions per paste; this only stops a runaway server. */
const MAX_ROUNDS = 40;

/**
 * Posts the paste, and while the server answers with a question asks it and posts again with the
 * reply appended. Resolves to the final response, or `undefined` if the user closed a question.
 */
export async function runCharacterPaste(
  client: Pick<PasteClient, "character">,
  req: Omit<CharacterPasteRequest, "answers">,
  ask: AskFn,
): Promise<CharacterPasteResponse | undefined> {
  const answers: Answer[] = [];
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const res = await client.character({ ...req, answers });
    if (!res.needs_answer) return res;
    const a = await ask(res.needs_answer);
    if (a === undefined) return undefined;
    answers.push(a);
  }
  throw new PasteError(0, "the server kept asking questions");
}

// ---------- the clipboard button (cmdPaste_Click) ----------

/** The text MME's own placeholder shows in an empty paste box counts as empty. */
export function isBlankPaste(text: string): boolean {
  return text.trim() === "";
}

/**
 * What the paste box holds after "Paste from clipboard": `clearFirst` is the answer to "Clear paste
 * area first?" (Yes replaces the box, No puts the clipboard above what is there).
 */
export function pasteIntoBox(box: string, clip: string, clearFirst: boolean): string {
  if (isBlankPaste(box) || clearFirst) return clip;
  return `${clip}\r\n\r\n${box}`;
}

// ---------- the preview ----------

export interface Change {
  label: string;
  before: string;
  after: string;
}

export interface Names {
  classes: Map<number, string>;
  races: Map<number, string>;
  items: Map<number, string>;
}

const STATS = ["Strength", "Intellect", "Willpower", "Agility", "Health", "Charm"];
const SLOTS = [
  "Head", "Ears", "Neck", "Back", "Torso", "Arms", "Wrist", "Wrist 2", "Hands", "Finger 1",
  "Finger 2", "Waist", "Legs", "Feet", "Worn", "Off-Hand", "Weapon", "Eyes", "Face", "Everywhere",
]; // prettier-ignore

/** What applying a paste would change on the character, for the preview. */
export function characterChanges(
  before: CharacterDoc,
  after: CharacterDoc,
  names: Names,
): Change[] {
  const out: Change[] = [];
  const add = (label: string, b: string | number | boolean, a: string | number | boolean) => {
    if (String(b) !== String(a)) out.push({ label, before: String(b), after: String(a) });
  };
  const nm = (m: Map<number, string>, n: number | null) =>
    n === null ? "(none)" : n === 0 ? "Any" : (m.get(n) ?? `#${n}`);
  add("Name", before.name || "(none)", after.name || "(none)");
  add("Race", nm(names.races, before.race), nm(names.races, after.race));
  add("Class", nm(names.classes, before.class), nm(names.classes, after.class));
  add("Level", before.level, after.level);
  add("Use character in filters", before.global_filter, after.global_filter);
  STATS.forEach((s, i) => add(s, before.stats[i] ?? 0, after.stats[i] ?? 0));
  const item = (n: number) => (n === 0 ? "(none)" : (names.items.get(n) ?? `#${n}`));
  SLOTS.forEach((s, i) => add(s, item(before.equipped[i] ?? 0), item(after.equipped[i] ?? 0)));
  add("Extra weight", before.add_weight, after.add_weight);
  add("Use extra weight", before.use_add_weight, after.use_add_weight);
  // the Sandbox has no list of what is carried, so the preview is where a change to it shows
  type Stack = { item: number; qty: number };
  const count = (l?: Stack[]) => (l ?? []).reduce((n, s) => n + s.qty, 0);
  // the quantity of each item, whatever the order or the split into stacks: a paste can swap one
  // item for another and leave the count where it was, and that still changes weight and abilities
  const held = (l?: Stack[]) => {
    const m = new Map<number, number>();
    for (const s of l ?? []) m.set(s.item, (m.get(s.item) ?? 0) + s.qty);
    return [...m]
      .filter(([, q]) => q !== 0)
      .sort((x, y) => x[0] - y[0])
      .join(";");
  };
  const stacks = (label: string, b?: Stack[], a?: Stack[]) => {
    const swapped = count(b) === count(a) && held(b) !== held(a);
    add(label, count(b), swapped ? `${count(a)} (different items)` : count(a));
  };
  stacks("Carried items", before.carried, after.carried);
  stacks("Stashed items", before.stash, after.stash);
  const learned = (d: CharacterDoc) => d.learned_spells.filter((n) => n > 0).length;
  add("Learned spells", learned(before), learned(after));
  return out;
}
