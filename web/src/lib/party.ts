// The party boxes of the Monsters tab, filled from realm characters: the wire types of
// `/api/party/*` (snake_case, as `bin/touchstone/src/party.rs`) and the one question Continue can
// ask. The server does the averaging and decides what the boxes get; nothing is computed here.
import type { AskFn, Prompt } from "./paste";

type FetchFn = typeof fetch;

/** The party boxes: index 0 of each column is the average, 1 to 6 the members. */
export interface PartyForm {
  name: string[];
  ac: string[];
  dr: string[];
  mr: string[];
  dodge: string[];
  hitpoints: string[];
  rest_hp: string[];
  regen_hp: string[];
  accy: string[];
  heals: string[];
  dmg: string[];
  spell_dmg: string[];
  swings: string[];
  anti_magic: number[];
  atk_last: boolean[];
  atk_last_tag: string[];
  am_total: string;
  party_total: string;
}

/** What Continue writes into the monster filter; a field is null when MME leaves it alone. */
export interface PartyFilter {
  party_size: string | null;
  damage: string | null;
  ac: string | null;
  dr: string | null;
  mr: string | null;
  dodge: string | null;
  hitpoints: string | null;
  anti_magic: string | null;
  rest_hp: string | null;
  accy: string | null;
  swings: string | null;
  damage_out_phys: string | null;
  damage_out_spell: string | null;
}

export interface PartyContinueRequest {
  form: PartyForm;
  current_damage: number;
  current_damage_out: [number, number];
  answer?: number;
}

export interface PartyContinueResponse {
  status: "applied" | "canceled" | "needs_answer" | "info";
  filter: PartyFilter | null;
  question: Prompt | null;
  message: string | null;
}

// ---------- client ----------

export class PartyError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function createPartyClient(fetchFn: FetchFn = (...a) => fetch(...a)) {
  async function post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetchFn(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const reason = (await res.text().catch(() => "")).trim();
      throw new PartyError(res.status, reason || `HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }
  return {
    /** Recounts every column's average box, the party size and the anti-magic total. */
    average: (form: PartyForm) => post<{ form: PartyForm }>("/api/party/average", { form }),
    partyContinue: (b: PartyContinueRequest) =>
      post<PartyContinueResponse>("/api/party/continue", b),
  };
}

export type PartyClient = ReturnType<typeof createPartyClient>;
export const partyClient = createPartyClient();

/** `cmdContinue_Click`: posts, and asks its one question if it has it. */
export async function runPartyContinue(
  client: Pick<PartyClient, "partyContinue">,
  req: Omit<PartyContinueRequest, "answer">,
  ask: AskFn,
): Promise<PartyContinueResponse | undefined> {
  let res = await client.partyContinue(req);
  if (res.status === "needs_answer" && res.question) {
    const a = await ask(res.question);
    if (a === undefined || typeof a !== "number") return undefined;
    res = await client.partyContinue({ ...req, answer: a });
  }
  return res;
}

export function emptyPartyForm(): PartyForm {
  const col = () => Array<string>(7).fill("");
  return {
    name: col(),
    ac: col(),
    dr: col(),
    mr: col(),
    dodge: col(),
    hitpoints: col(),
    rest_hp: col(),
    regen_hp: col(),
    accy: col(),
    heals: col(),
    dmg: col(),
    spell_dmg: col(),
    swings: col(),
    anti_magic: Array<number>(7).fill(0),
    atk_last: Array<boolean>(7).fill(false),
    atk_last_tag: col(),
    am_total: "",
    party_total: "",
  };
}
