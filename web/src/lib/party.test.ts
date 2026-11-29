import { describe, expect, it, vi } from "vitest";
import { createPartyClient, emptyPartyForm, PartyError, runPartyContinue } from "./party";
import type { Prompt } from "./paste";

const q = (text: string): Prompt => ({
  kind: "yes_no_cancel",
  text,
  default: 2,
  answer: null,
});

describe("Continue", () => {
  it("continue asks its question once and re-posts with the answer", async () => {
    const client = {
      partyContinue: vi.fn(async (b: { answer?: number }) =>
        b.answer === undefined
          ? { status: "needs_answer" as const, filter: null, question: q("update?"), message: null }
          : { status: "applied" as const, filter: null, question: null, message: null },
      ),
    };
    const res = await runPartyContinue(
      client,
      { form: emptyPartyForm(), current_damage: 5, current_damage_out: [0, 0] },
      async () => 7,
    );
    expect(res?.status).toBe("applied");
    expect(client.partyContinue).toHaveBeenCalledTimes(2);
    expect(client.partyContinue).toHaveBeenLastCalledWith(expect.objectContaining({ answer: 7 }));
  });

  it("changes nothing when the question is dismissed", async () => {
    const client = {
      partyContinue: vi.fn(async () => ({
        status: "needs_answer" as const,
        filter: null,
        question: q("update?"),
        message: null,
      })),
    };
    const res = await runPartyContinue(
      client,
      { form: emptyPartyForm(), current_damage: 5, current_damage_out: [0, 0] },
      async () => undefined,
    );
    expect(res).toBeUndefined();
    expect(client.partyContinue).toHaveBeenCalledTimes(1);
  });
});

describe("client", () => {
  it("posts the form to /api/party/average and the request to /api/party/continue", async () => {
    const form = emptyPartyForm();
    form.name[1] = "A";
    form.ac[1] = "40";
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ form })));
    const c = createPartyClient(fetchFn as unknown as typeof fetch);
    const sent = (k: number) => {
      const [path, init] = fetchFn.mock.calls[k] as unknown as [string, RequestInit];
      return { path, method: init.method, body: JSON.parse(String(init.body)) as unknown };
    };

    expect(await c.average(form)).toEqual({ form });
    expect(sent(0)).toEqual({ path: "/api/party/average", method: "POST", body: { form } });

    const req = { form, current_damage: 99999, current_damage_out: [0, 0] as [number, number] };
    await c.partyContinue(req);
    expect(sent(1)).toEqual({ path: "/api/party/continue", method: "POST", body: req });
  });

  it("turns a failure into a PartyError with the server's reason", async () => {
    const fetchFn = vi.fn(async () => new Response("calculation error 6", { status: 400 }));
    const c = createPartyClient(fetchFn as unknown as typeof fetch);
    const failed = c.average(emptyPartyForm());
    await expect(failed).rejects.toBeInstanceOf(PartyError);
    await expect(failed).rejects.toMatchObject({ status: 400, message: "calculation error 6" });
  });
});

describe("the form", () => {
  it("an empty form has seven boxes per column", () => {
    const f = emptyPartyForm();
    // index 0 is the average box, 1 to 6 the members
    expect(f.name).toHaveLength(7);
    expect(f.anti_magic).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(f.atk_last).toHaveLength(7);
  });
});
