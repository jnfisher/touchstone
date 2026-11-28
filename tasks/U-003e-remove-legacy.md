---
id: U-003e
title: Remove Paste Party; the paste dialog becomes Import from game text
model: sonnet
phase: 7
depends: [U-003d]
touches:
  - bin/touchstone/src/paste.rs
  - bin/touchstone/src/party.rs
  - bin/touchstone/src/api.rs
  - bin/touchstone/src/lib.rs
  - bin/touchstone/tests/all/paste.rs
  - bin/touchstone/tests/all/party.rs
  - bin/touchstone/tests/all/main.rs
  - web/src/lib/paste.ts
  - web/src/lib/paste.svelte.ts
  - web/src/lib/paste.test.ts
  - web/src/lib/party.ts
  - web/src/lib/party.test.ts
  - web/src/lib/partyrealm.ts
  - web/src/lib/partyrealm.test.ts
  - web/src/lib/components/paste/PasteDialog.svelte
  - web/src/lib/components/paste/PartyTable.svelte
  - docs/design.md
  - docs/differences.md
---

## Goal
Pasting a party's game text is gone: the dialog's Party tab, the party table, and
`POST /api/paste/party` with its text parser handler. What survives is the one-character paste,
shown as a single dialog titled "Import from game text". A party built from realm characters on the
Monsters tab ("Fill party") keeps working; the two server calls it needs move to
`POST /api/party/average` and `POST /api/party/continue`. Last of the U-003 cut-list cards
(`docs/ui-overhaul.md`, "Cut list": Paste Party removed, Paste Character kept).

## Read
- `docs/ui-overhaul.md`: "What does not change" and "Cut list".
- `bin/touchstone/src/paste.rs` from `// ---------- party paste ----------` to the end
  (`PartyFormJson`, `PastePartyRequest`, `PastePartyResponse`, `PartyQuestion`, `paste_party`,
  `party_route`, `PartyContinueRequest`, `PartyFilter`, `PartyContinueResponse`, `filled`,
  `party_continue`, `party_continue_route`), and `Answer`, `Prompt` near the top.
- `bin/touchstone/tests/all/paste.rs`: `party_world`, `party_request` and the four `party_*` tests.
- `web/src/lib/paste.ts` whole; `web/src/lib/partyrealm.ts` whole (`PartyDeps`, `partyFromRealm`)
  and `partyrealm.test.ts` (`deps`); `web/src/lib/components/paste/PasteDialog.svelte` whole;
  `web/src/lib/components/MonsterFilters.svelte` (`fillParty`), to see the caller that must keep
  working.

## Do
Constraints: nothing in `crates/` changes (`touchstone_rules::paste_party` and
`fixtures/rules/paste_party.json` stay with their tests). `POST /api/paste/character` is not
touched. The party averages and the filter values "Fill party" writes are the same numbers and
texts as today: the code moves, it is not rewritten.

1. **Server: `bin/touchstone/src/party.rs`** (new; `pub mod party;` in `lib.rs`). Its module
   comment: the party boxes of the Monsters tab, filled from realm characters; the averaging is
   MME's `CalculateAveragePartyStats` and the hand-over is frmPasteChar `cmdContinue_Click`. Move
   into it from `paste.rs`, unchanged: `PartyFormJson` with `to_form`/`from_form` and `strings`,
   `PartyContinueRequest`, `PartyFilter`, `PartyContinueResponse`, `filled`, `party_continue`
   (it imports `Answer` and `Prompt` from `crate::paste` and `VB_CANCEL`, `VB_YES` from
   `touchstone_rules::paste_char`). Add:
   - `PartyAverageRequest { form: PartyFormJson }` (`#[serde(default)]`) and
     `PartyAverageResponse { form: PartyFormJson }`;
   - `pub fn average(req: &PartyAverageRequest) -> PartyAverageResponse`: `to_form`, then
     `paste_party::calculate_average_party(&mut form, 0)`, then `from_form` (the branch
     `paste_party` ran for an empty text);
   - `average_route` (`Body<PartyAverageRequest>`, no state needed) and `continue_route` (the
     body of today's `party_continue_route`). Both answer through `crate::calc::json`.
   `party.rs` also needs `crate::detail::nmr_ver`, `touchstone_vb6 as vb`,
   `touchstone_rules::paste_party::{self, PartyForm}` and `touchstone_model::World`. In `paste.rs`
   `Answer` and `Prompt` are already `pub` with `pub` fields; nothing there changes visibility.
2. **Server: routes.** In `api.rs` delete `/api/paste/party` and `/api/paste/party/continue`; add
   `.route("/api/party/average", post(party::average_route))` and
   `.route("/api/party/continue", post(party::continue_route))`; add `party` to the `use crate::{...}` list.
   JSON, unchanged field names: average takes `{form}` and answers `{form}`; continue takes
   `{form, current_damage, current_damage_out, answer}` and answers `{status, filter, question, message}`.
3. **Server: `paste.rs`.** Delete what is left of the party section: `PasteAttackPrompt`,
   `PastePartyRequest`, `AttackAsk`, `PastePartyResponse`, `PartyQuestion`, `NO_DATA`, `class_list`,
   `race_list`, `paste_party`, `party_route`, `party_continue_route`, and the imports that become
   unused. The module comment names only `POST /api/paste/character`.
4. **Server tests.** New `tests/all/party.rs` (`mod party;` in `main.rs`), using
   `crate::paste::{app_for, fixture, party_world, post}` (make `party_world` `pub(crate)`):
   - `averages_follow_the_boxes`: today's `party_edits_recount_the_averages`, posting `{form}` to
     `/api/party/average` (comment above the expectations: `CalculateAveragePartyStats`: AC 40 and
     60 average 50, two members);
   - `continue_builds_the_filter`: today's `party_continue_builds_the_filter` with the path
     `/api/party/continue`, comments kept;
   - `paste_party_routes_are_gone`: POST `{}` to `/api/paste/party` and
     `/api/paste/party/continue` is `StatusCode::NOT_FOUND`.
   In `tests/all/paste.rs` delete `party_request` and the four `party_*` tests.
5. **Web: `web/src/lib/party.ts`** (new). Move from `paste.ts`: `PartyForm`, `emptyPartyForm`,
   `PartyFilter`, `PartyContinueRequest`, `PartyContinueResponse`, `runPartyContinue`. Add
   `PartyError` (same shape as `PasteError`), `createPartyClient(fetchFn)` returning
   `{ average: (form: PartyForm) => Promise<{ form: PartyForm }>` (POSTs `{form}` to
   `/api/party/average`) and `partyContinue: (b: PartyContinueRequest) => Promise<PartyContinueResponse>`
   (POSTs to `/api/party/continue`) `}`, `PartyClient` and `partyClient`. `runPartyContinue` takes
   `Pick<PartyClient, 'partyContinue'>`; `Prompt` and `AskFn` are imported from `./paste`.
6. **Web: `paste.ts`.** Delete `PartyForm`, `PARTY_COLUMNS`, `PartyColumn`, `PartyAsk`,
   `PartyPasteRequest`, `PartyPasteResponse`, `PartyFilter`, `PartyContinueRequest`,
   `PartyContinueResponse`, the client's `party` and `partyContinue`, `runPartyPaste`,
   `runPartyContinue`, `emptyPartyForm`, `megaDamage`, `partyMembers`. What stays: `Answer`,
   `VB_YES`, `VB_NO`, `VB_CANCEL`, `PromptKind`, `Prompt`, `PasteEvent`, `CharacterPasteRequest`,
   `CharacterPasteResponse`, `PasteError`, `createPasteClient` (`character` only), `PasteClient`,
   `pasteClient`, `AskFn`, `runCharacterPaste`, `isBlankPaste`, `pasteIntoBox`, `Change`, `Names`,
   `characterChanges`. Delete `paste.svelte.ts` (nothing reads the party filter it held).
7. **Web: `partyrealm.ts`.** Import the party types and `partyClient` from `./party`. `PartyDeps`
   replaces `paste` with `party: Pick<PartyClient, 'average' | 'partyContinue'>`
   (`defaultPartyDeps.party = partyClient`). In `partyFromRealm`:
   `const counted = await deps.party.average(built);` and `runPartyContinue(deps.party, ...)`.
   `MonsterFilters.svelte` needs no change.
8. **Web: the dialog.** Delete `components/paste/PartyTable.svelte`. `PasteDialog.svelte` keeps its
   file name, its props (`store`, `onclose`, `client`) and `QuestionDialog.svelte`, and becomes the
   character view only:
   - remove the `tab` state and the two tab buttons, everything under `// ---- party ----`,
     `FILTER_LABELS`, the `{:else}` party branch, and the imports of `PartyTable`,
     `getPasteStore`, `getMonsterFilterStore`, `boxesFromFilter` and the party names from `$lib/paste`;
   - the heading text and the dialog's `aria-label` are "Import from game text"; the default
     question title passed to `ask` stays 'Paste';
   - everything else is as U-003d left it: the text box, "Unequip slots the pasted inventory does
     not fill", "Paste from clipboard", "Preview", the changes table, the messages list, Cancel and
     "Apply to character".
9. **Web tests.**
   - New `party.test.ts`: 'continue asks its question once and re-posts with the answer' (moved
     from `paste.test.ts`, importing from `./party`); 'posts the form to /api/party/average and the
     request to /api/party/continue' (a fake `fetch`; check both paths, `POST`, and the bodies);
     'turns a failure into a PartyError with the server's reason'; 'an empty form has seven boxes
     per column' (`emptyPartyForm().name` has length 7, index 0 being the average).
   - `paste.test.ts`: delete the block 'party prompt loop', the tests 'reads MegaMUD damage
     averages' and 'lists members that have a name', the `partyRes` helper and the unused imports.
   - `partyrealm.test.ts`: `deps()` provides `party: { average: vi.fn(async (form: unknown) =>
     ({ form })), partyContinue: vi.fn() }`; the two `d.paste.partyContinue` uses become
     `d.party.partyContinue`; `emptyPartyForm` and `PartyFilter` are imported from `./party`.
10. **Docs.** `docs/design.md`, "Server and API": add a bullet for `POST /api/paste/character`
    (the game's `stat`, `inventory`, `spells` and `powers` output in, the character and MME's
    question boxes out; a question without an answer comes back as `needs_answer`) and one for
    `POST /api/party/{average,continue}` (the Monsters tab's party boxes from realm characters).
    `docs/differences.md`: in "## Paste party (P3-41)" add a first bullet: the Paste Party screen
    and `POST /api/paste/party` were removed in U-003e; the rules module stays, and its averaging
    and Continue serve realm parties at `/api/party/average` and `/api/party/continue`. In
    "## Calculators on realm characters (R-003)" delete the bullet "The paste dialog's Continue now
    writes the party boxes of the Monsters tab too ..." (that dialog tab is gone), and in the bullet
    before it say "The server's party code then averages them" where it says "paste-party code".

Test ids. Removed: `paste-tab-character`, `paste-tab-party`, `party-text`, `party-clipboard`,
`party-preview`, `party-note`, `party-filter`, `party-continue`, `party-table`, `party-average`,
`party-member-*`. Kept on the dialog: `paste-dialog`, `paste-close`, `paste-error`, `paste-note`,
`paste-text`, `paste-unequip`, `paste-clipboard`, `paste-preview`, `paste-preview-panel`,
`paste-changes`, `paste-nochanges`, `paste-messages`, `paste-apply`, and the `paste-question*` and
`paste-q-*` ids of `QuestionDialog`. Kept on the Monsters tab: `mf-party`, `mf-party-*`,
`party-realm`, `party-realm-fill`, `party-realm-note`. No `web/scripts/*.cjs` uses a removed id.

Decisions
- The realm party is a kept feature and needs the averaging and Continue code, so those two handlers
  move to `/api/party/*` instead of staying under a `paste` path that no longer exists as a feature.
  The old paths are not kept as aliases: the web app is the only client and ships with the server.
- The new average endpoint answers `{form}` only; the old reply's `status`, `messages`, `prompts`,
  `needs_answer` and `error` described a text paste.
- The dialog keeps its component name and `paste-*` test ids so the shell (`+layout.svelte`,
  `options.pasteOpen`) and U-040 need no change to keep opening it.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `tools/guard.sh` pass; `cargo test -p touchstone averages_follow_the_boxes`,
  `cargo test -p touchstone continue_builds_the_filter`, `cargo test -p touchstone paste_party_routes_are_gone`
  and `cargo test -p touchstone paste_character_matches_fixture_cases` pass.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/party.test.ts src/lib/partyrealm.test.ts src/lib/paste.test.ts)` passes.
- `grep -rn "paste/party" bin/touchstone/src web/src` prints nothing.
- `grep -rnE "PartyTable|runPartyPaste|megaDamage|paste-tab-|getPasteStore|paste\.svelte" web/src` prints nothing.
- `grep -o 'data-testid="paste-[a-z-]*"' web/src/lib/components/paste/PasteDialog.svelte | sort -u | wc -l` prints `13`.
- `git diff --stat main -- crates fixtures` is empty.
