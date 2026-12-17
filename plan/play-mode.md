# Play mode: dice rolling and initiative tracking

This plan covers live-table dice rolling, initiative tracking, and the Plan/Prep vs. Play mode architecture for Subsidm (D&D 2024 5e, SRD 5.2.1). It is DM-only for the skateboard release while establishing scalable mode boundaries and storage seams for a future player-facing companion app and a later themed UI redesign. No virtual tabletop features (maps, tokens, or grids) are in scope.

## Open decisions

Confirm these before implementation starts (each has a recommended default):

1. **Play mode navigation — dedicated `/play` route or in-place header toggle?**
   - *Recommendation:* A `/play` route paired with a **Prep / Play** toggle in the header. URLs stay bookmarkable at the table, Prep (`/` and `/chat/[id]`) stays uncluttered, and root-level providers in `app/layout.tsx` preserve both encounter state and the active Prep chat across mode switches.
2. **Play-mode chat drawer — separate Play thread or shared with Prep's active chat?**
   - *Recommendation:* Separate lightweight Play thread (with its own in-place New Chat reset), while preserving Prep's active thread and draft when switching back to Prep. Quick mid-combat lookups stay out of Prep transcripts.
3. **Include optional HP and 2024 conditions in the skateboard tracker, or ship initiative order only first?**
   - *Recommendation:* Include lightweight optional HP (`current / max / temp`), 2024 SRD 5.2.1 conditions, and a Concentration flag on combatants from PR 1, left blank/optional by default. It avoids a schema change later, solves the main combat bookkeeping friction at the table, and directly aligns with future shared player health.
4. **Should chat `roll_dice` tool outputs append to the Play-mode roll log?**
   - *Recommendation:* Yes. Tag chat-originated rolls with `source: 'chat'` and forward completed `tool-roll_dice` outputs into `PlaySessionProvider` so the DM has one history of every roll made during the session.
5. **Encounter scope before Campaigns ship — single active encounter or multiple saved encounters?**
   - *Recommendation:* Support multiple saved encounters per user (with one active at a time) plus an optional `campaignId: string | null` field, matching the `SavedCard` seam. DMs can draft encounters in Prep ahead of a session without waiting on Campaigns.
6. **Roll log persistence — ephemeral in memory or persisted (last 50 rolls)?**
   - *Recommendation:* Persist the last 50 rolls in `localStorage` (signed out) and server storage (signed in) with a one-click Clear button so an accidental page refresh mid-combat never loses a roll.

---

## Plan/Prep vs. Play across DM and Player roles

Mode switching scales cleanly when each mode has a clear job and owns a distinct surface, while shared domain state lives behind role-aware boundaries:

| Mode | DM workflows (skateboard) | Player workflows (future companion app) | System boundary |
|---|---|---|---|
| **Plan / Prep** (`/` & `/chat/[id]`) | Full-width chat with Subsidm for generation & rules prep, Saved Cards library, drafting encounters (`status: 'prep'`), campaign prep | Join campaign, view/edit own character sheet & inventory, review shared party info | User-owned prep records in `DocumentStore` (`chat`, `card`, `encounter`); route-level chat state preserved across mode switches |
| **Play** (`/play`) | Active encounter (turn order, hidden combatants, exact enemy HP, conditions), quick/secret dice, at-a-glance player sheets, compact Ask Subsidm drawer | Join live table session, see projected turn order (no hidden foes, coarse enemy health) + public roll feed, roll public dice, update own HP/conditions/initiative | Solo DM uses `PlayStore`; multi-user table plugs a campaign/table-scoped `TableSessionStore` + server-side role projector into `PlaySessionProvider` |

---

## DM workflows at the table

Design goal: a beginner or mid-combat DM reaches any common action in one or two taps, with no nested menus and no ambiguity over what was rolled.

### Dice rolling

- **Quick-roll bar:** One-tap buttons for `d4`, `d6`, `d8`, `d10`, `d12`, `d20`, and `d100`, plus a compact modifier stepper (`-5` to `+15` or direct numeric input) and a **Normal / Advantage / Disadvantage** toggle (applies to `d20` rolls).
- **Expression input:** Freeform dice notation for anything else — e.g. `2d6+3`, `8d6`, `4d6kh3` (keep highest 3), `2d20kl1` (keep lowest 1), `1d20+5`, plus an optional short label (e.g. "Goblin scimitar", "Stealth").
- **Result breakdown:** Every roll displays the total prominently alongside the individual die faces, kept vs. dropped dice (clearly marked for Advantage/Disadvantage or `kh`/`kl`), and modifier. Natural 20s and natural 1s on a `d20` are highlighted visually without hardcoding house rules.
- **Visibility toggle (future-ready):** Each roll carries `visibility: 'table' | 'dm-only'` (defaults to `'table'` or DM preference). In DM-only mode this is a subtle badge; when the player app arrives, `'dm-only'` rolls stay private to the DM.
- **Roll log:** Chronological list of recent rolls (capped at 50) with one-tap **Re-roll** and **Copy** actions.

### Initiative tracking

- **Adding combatants:**
  - **From saved cards:** Read shared card state from `CardLibraryContext` (via a zero-arg `useCardLibraryContext()` hook exported from `components/card-library-provider.tsx`, matching `components/saved-cards.tsx` — not `useCardLibrary(signedIn)`, which creates an isolated state instance). Pick from saved `character` and `npc` cards (and future `player` cards). Importing a `character` card auto-fills `name`, `cardId`, and `initiativeMod` derived from `abilities.dexterity` (`Math.floor((dex - 10) / 2)`). Importing an `npc` card fills `name` and `cardId` (current `npc` cards in `lib/cards/kinds/npc.ts` are narrative-only and carry no DEX/HP fields, so `initiativeMod` defaults to `0` and is editable inline).
  - **Quick ad-hoc entry:** Type a name, optional count (e.g. "Goblin" × `3` creates `Goblin 1`, `Goblin 2`, `Goblin 3` or a single grouped entry), optional initiative modifier, and optional HP/AC.
- **Rolling or entering initiative:**
  - Click **Roll** on any combatant to roll `1d20 + initiativeMod` (recorded in the roll log with `source: 'initiative'`), or **Roll All Unrolled** to roll every combatant with `initiative === null` in a single batch (`appendRolls`).
  - Click any combatant's initiative value to type a manual number — essential for tables where players roll physical dice and call out their totals.
- **Turn order and ties (2024 5e SRD 5.2.1):**
  - Combatants sort descending by `initiative`.
  - Per SRD 5.2.1, ties among monsters/NPCs or between monsters and players are decided by the DM, and ties among players are decided by the players. Provide up/down reorder controls on tied combatants (backed by a numeric `tieBreaker` / explicit order index) rather than enforcing an uneditable tie-break rule.
  - **Round counter** starts at `1`, with **Next Turn** and **Previous Turn** controls (advancing past the last combatant increments `round` and wraps to index `0`). Adding or removing a combatant mid-combat preserves whose turn is currently active.
- **Optional HP, AC, and 2024 conditions:**
  - **HP:** Optional `{ current, max, temp }`. When set, combatant rows show current/max (+ temp) with quick damage/heal entry (`-5`, `-1`, `+1`, `+5`, or enter a delta; damage absorbs `temp` HP first and clamps `current` at `0`). Combatants without HP set stay compact.
  - **Conditions (SRD 5.2.1):** Toggleable chips from the 15 standard 2024 conditions (`Blinded`, `Charmed`, `Deafened`, `Exhaustion` with level 1–6, `Frightened`, `Grappled`, `Incapacitated`, `Invisible`, `Paralyzed`, `Petrified`, `Poisoned`, `Prone`, `Restrained`, `Stunned`, `Unconscious`) plus a **Concentration** toggle.
  - **Card peek:** Clicking a combatant linked to a `cardId` opens its saved card view (read-only) so the DM sees personality, voice, skills, or spells without leaving the tracker.
- **Encounter lifecycle:** Draft encounters in Prep (`status: 'prep'`), start combat in Play (`status: 'active'`), and **End / Reset** when combat finishes (clears rolls or archives as `ended`).

---

## Roll execution: client-side, chat tool, or both?

**Both, backed by one pure shared dice engine (`lib/play/dice.ts`).**

| Path | When used | Where it runs | Why |
|---|---|---|---|
| **Direct UI roller & initiative** (primary) | Live table rolls, initiative, quick attacks/checks | Client-side via `crypto.getRandomValues` (unbiased rejection sampling) | Zero latency, zero tokens, works offline and signed out. An LLM should never sit in the hot path of rolling a d20. |
| **Chat `roll_dice` tool** (secondary) | Conversational requests ("roll 4d6 drop lowest", "roll a d12 encounter", "roll Perception at +4 for the guard") | Server-side tool execution in `app/api/chat/route.ts` using the exact same `lib/play/dice.ts` | Prevents the LLM from inventing biased "random" numbers while keeping Subsidm in character. |

### How the chat `roll_dice` tool fits existing seams

- Defined in `lib/play/tools.ts` and merged alongside `cardTools()` in `app/api/chat/route.ts` (`tools: { ...cardTools(), ...playTools() }`).
- Input schema (Zod): `{ expression: string, mode?: 'normal' | 'advantage' | 'disadvantage', label?: string }`.
- Output: a validated `RollResult` object stored in the assistant message's tool part (`tool-roll_dice`), just like card tool parts.
- Persistence gate (`lib/ai/reply.ts`): update `hasAssistantContent()` to return `true` when an assistant message contains a valid `tool-roll_dice` (`output-available`) part even if there is no follow-up text, so `app/api/chat/route.ts` always persists roll-only replies.
- Rendering & forwarding: `components/chat-message.tsx` renders `tool-roll_dice` parts with a compact inline `RollResultView` (not a savable library card — rolls are transient events, not reusable library assets). `components/chat.tsx` accepts an optional `onRoll?: (entry: RollEntry) => void` callback so completed `tool-roll_dice` outputs append to `PlaySessionProvider`'s roll log.
- Prompting: `lib/ai/prompts.ts` instructs Subsidm to call `roll_dice` whenever asked to roll dice, then add at most one short in-character sentence without altering or restating different numbers.
- Mock model: `lib/ai/mock.ts` recognizes a roll keyword (e.g. `/\broll\b/i`) and emits a deterministic `roll_dice` tool call followed by an in-character line, preserving the zero-token testing workflow.

---

## Data model and persistence

All play-mode types live in `lib/play/types.ts`, validated with `zod`, using `crypto.randomUUID()` for IDs.

### Core contracts

```ts
export type RollMode = 'normal' | 'advantage' | 'disadvantage';
export type RollVisibility = 'table' | 'dm-only';
export type RollSource = 'roller' | 'initiative' | 'chat';

export interface DieResult {
  sides: number;
  value: number;
  kept: boolean;
}

export interface RollGroup {
  count: number;
  sides: number;
  keep?: { which: 'highest' | 'lowest'; count: number };
  results: DieResult[];
}

export interface RollEntry {
  id: string;
  version: 1;
  expression: string;        // raw input, e.g. "2d6+3"
  normalized: string;        // canonical notation, e.g. "2d6 + 3"
  mode: RollMode;
  groups: RollGroup[];
  modifier: number;
  total: number;
  label?: string;
  actorName?: string;
  combatantId?: string;
  visibility: RollVisibility;
  source: RollSource;
  createdAt: number;
}

export type SrdCondition =
  | 'blinded' | 'charmed' | 'deafened' | 'exhaustion' | 'frightened'
  | 'grappled' | 'incapacitated' | 'invisible' | 'paralyzed' | 'petrified'
  | 'poisoned' | 'prone' | 'restrained' | 'stunned' | 'unconscious';

export interface ConditionEntry {
  name: SrdCondition;
  level?: number;            // 1-6 for exhaustion
}

export interface CombatantHp {
  current: number;
  max: number;
  temp: number;
}

export type CombatantKind = 'player' | 'npc' | 'monster';

export interface Combatant {
  id: string;
  name: string;
  kind: CombatantKind;
  cardId?: CardId;           // links to saved character / npc / future player card
  ownerUserId?: string;      // future player app: player who owns this combatant
  initiative: number | null;
  initiativeMod: number;
  tieBreaker: number;        // manual order among tied initiatives
  hp: CombatantHp | null;
  ac: number | null;
  conditions: ConditionEntry[];
  concentrating: boolean;
  hidden: boolean;           // DM-only combatants not yet revealed to players
  notes?: string;
}

export type EncounterStatus = 'prep' | 'active' | 'ended';

export interface Encounter {
  id: string;
  version: 1;
  userId: string;            // 'local' in browser storage
  campaignId: string | null; // optional now; scopes to a campaign later
  name: string;
  status: EncounterStatus;
  round: number;
  activeIndex: number;
  combatants: Combatant[];
  createdAt: number;
  updatedAt: number;
}
```

### Persistence seam (`PlayStore`)

Follow the same adapter pattern as `CardLibrary` (`lib/cards/library.ts`): define a narrow `PlayStore` interface in `lib/play/store.ts` so UI code never talks directly to `localStorage` or `DocumentStore`.

```ts
export interface PlayStore {
  listEncounters(): Promise<Encounter[]>;
  saveEncounter(encounter: Encounter): Promise<Encounter>;
  removeEncounter(id: string): Promise<void>;
  listRolls(): Promise<RollEntry[]>;
  appendRolls(entries: RollEntry[]): Promise<RollEntry[]>; // batch-safe; returns capped list (max 50)
  clearRolls(): Promise<void>;
}
```

- **Signed out (`lib/play/browser-store.ts`):** Persists to `localStorage` under `subsidm:encounters` and `subsidm:rolls`, parsing every entry through Zod on read and ignoring malformed records gracefully.
- **Signed in (`lib/play/store-store.ts` + `app/actions/playActions.ts`):**
  - Extend `Collection` in `lib/storage/types.ts` with `'encounter'` and `'roll'`.
  - **Owner-verified writes:** Because `saveEncounter(encounter)` accepts a caller-supplied `id`, `createStorePlayStore` pre-reads `store.get<Encounter>('encounter', encounter.id)` and rejects when `existing && existing.userId !== userId` (matching the existing `chat` save check in `app/api/chat/route.ts`).
  - **Concurrency-safe roll log:** Store each roll as its own `'roll'` document (indexed by `userId` and timestamp, pruning beyond the newest 50 on write or read) rather than doing an unserialized `get` → append → `put` on one shared document. Combined with `appendRolls(entries)` for batch actions like "Roll All Unrolled", concurrent UI and chat rolls never overwrite each other.
  - **Redis string-field codec:** `@upstash/redis` `hgetall` auto-deserializes numeric-looking string values (e.g. an encounter named `"101"`) into `number`, which fails strict `z.string()` validation on read. Store structured encounter and roll payloads through an explicit codec (serializing payload JSON or normalizing string fields before Zod validation) and keep nullable fields explicit (`null`) so Redis hash updates overwrite cleanly.
- **Client state (`components/play-session-provider.tsx`):** Provided alongside `CardLibraryProvider` in `components/providers.tsx`. Picks browser or server store based on `signedIn`, applies optimistic updates for instant table feel (HP ticks, turn changes, rolls), and syncs to storage asynchronously.

---

## Prep and Play mode split

Keep the UI light, semantic, and **decoupled from Radix / shadcn/ui** so the upcoming themed UI redesign can swap visual primitives without rewriting play-mode logic or state. Use standard HTML elements (`<button>`, `<input>`, `<details>`, `<section>`) and Tailwind utility classes inside `components/play/*`.

### Mode switching & preserving chat state

- **Header toggle:** Add a two-state **Prep | Play** segmented link in `components/header.tsx` (always visible, signed in or out). Store the last-used mode in `localStorage` (`subsidm:mode`) as a hint, while URLs (`/` / `/chat/[id]` vs. `/play`) remain the source of truth.
- **Preserving Prep chat across mode switches:** Today `app/page.tsx` mints a fresh `crypto.randomUUID()` on every visit to `/`, so navigating `/` → `/play` → `/` discards unsigned-out transcripts and drafts. To make switching lossless:
  - Keep a lightweight `PrepChatStateProvider` (or remember the active Prep `chatId`, draft, and unsigned-out messages above the route boundary in `components/providers.tsx`, and remember the last `/chat/[id]` URL for signed-in users) so returning to **Prep** restores the exact thread and draft the DM left.
  - Parameterize `PromptForm`'s **New Chat** action (`onNewChat?: () => void`) instead of hardcoding `router.push('/')`, so starting a new chat inside Play resets the Play drawer in place instead of navigating to `/`.
- **Container-scoped embedded `Chat`:** Today `components/chat-panel.tsx` uses `fixed inset-x-0 bottom-0` across the full viewport and `lib/hooks/use-at-bottom.tsx` listens on `window`. Add `layout?: 'page' | 'embedded'` to `Chat` and `ChatPanel` (and an optional scroll-container `ref` to `useAtBottom`) so Play's **Ask Subsidm** side drawer / mobile tab renders cleanly inside its container without covering the Initiative Tracker or Dice Roller.

### Layout

- **Desktop (`/play`):** Two-column layout — Initiative Tracker on the left (main area), Dice Roller + Roll Log stacked on the right, with a toggleable **Ask Subsidm** drawer (`<Chat layout="embedded" onRoll={...} />`) one click away without crowding the tracker.
- **Tablet / Mobile (`/play`):** Single-column layout with a sticky 3-tab strip (**Initiative**, **Dice**, **Chat**) and a mini active-turn banner pinned at the top so the DM never loses track of whose turn it is while rolling or asking a rules question.

---

## Future player-facing app seam

`DocumentStore` is intentionally single-owner (`listByUser` indexes and filters strictly by `userId`), which keeps the DM's private chats, library cards, and prep encounters isolated. A future player-facing app cannot query the DM's `DocumentStore` records through `listByUser` — instead, shared live play layers cleanly beside it:

1. **Campaign / TableSession store boundary:** Keep `DocumentStore` for private user-owned prep records. When shared play lands, introduce a campaign/table-scoped `TableSessionStore` (indexed by `campaignId` / `tableId` with explicit member roles: `dm | player`) so players can load the active table session, their own assigned character view, and the shared roll feed without direct access to the DM's private library.
2. **Server-side role projection:** Project shared state on the server per member role before sending it to any client:
   - `RollEntry.visibility` (`'table' | 'dm-only'`) keeps DM-only rolls in the DM's view while streaming public rolls to the table.
   - `Combatant.hidden` keeps unrevealed ambushers in the DM's turn order without appearing on player screens.
   - Enemy HP projects to players as coarse health bands (e.g. Healthy / Bloodied / Down) while the DM sees exact `{ current, max, temp }`, and players see their own exact HP.
   - `Combatant.ownerUserId` scopes allowed player actions (rolling their own initiative, updating their own HP/conditions, viewing their linked character card).
3. **Sync transport behind `PlaySessionProvider`:** Today `PlaySessionProvider` reads/writes through `PlayStore` (browser or single-DM server actions). Later, a `PlaySyncAdapter` (SSE or WebSockets backed by a host-portable pub/sub or database stream) plugs into the same provider interface so Play UI components stay unchanged while state syncs live across devices.
4. **Shared rolls and cards:**
   - In a shared table session, rolls execute on the server using the same `lib/play/dice.ts` engine so every player sees one verifiable roll feed.
   - `Combatant.cardId` connects combatants to saved `character` / `npc` / future `player` cards, and future `inventory` records reference saved `item` cards by `cardId` (per `docs/architecture/cards.md`), enabling at-a-glance player sheets without duplicating stats.

---

## Test strategy

Every check runs locally and in CI with zero paid API tokens (`pnpm test`, `pnpm lint && pnpm format:check && pnpm type-check`, and `AI_MODEL=mock:dm pnpm build`).

1. **Dice engine unit tests (`lib/play/dice.test.ts`):**
   - Expression parsing: `d20`, `1d20+5`, `2d6-1`, `4d6kh3`, `2d20kl1`, whitespace, case-insensitivity.
   - Advantage / Disadvantage: expands single `d20` to two rolls, marks higher/lower die as `kept`, computes exact total with modifier.
   - Input bounds & error handling: rejects zero/negative sides, non-dice strings, and excessive counts/sides (e.g. `>100` dice or `>1000` sides) with clear errors.
   - Deterministic RNG injection: verifies exact totals, kept masks, and rejection-sampling bounds.
2. **Encounter logic unit tests (`lib/play/encounter.test.ts`):**
   - Sorting descending by initiative, preserving `tieBreaker` order, placing `null` initiatives at the bottom.
   - Turn advancement (`nextTurn` / `prevTurn`) and round increment/decrement on wrap-around.
   - Mid-combat add/remove/reorder preserving the currently active combatant.
   - HP math: temp HP absorbs damage first, healing caps at `max`, `current` clamps at `0`.
   - 2024 SRD 5.2.1 condition toggling and Exhaustion level clamping (1–6).
   - DEX modifier derivation from saved `character` cards.
3. **Storage contract & codec tests (`lib/play/store-contract.test.ts`):**
   - Mirrors `lib/cards/library-contract.test.ts`: runs one shared contract suite against `createBrowserPlayStore`, `createStorePlayStore(createMemoryStore(), userId)`, and the Upstash adapter (mocked Redis fetch).
   - Verifies CRUD, roll-log 50-entry cap, **concurrent `appendRolls` / multi-writer safety**, **owner-check rejection on `saveEncounter` with another user's `id`**, **numeric-looking string names (e.g. `"101"`) round-tripping through Upstash**, empty-list safety, and malformed-JSON resilience.
4. **Chat `roll_dice` tool, persistence & mock tests (`lib/play/tools.test.ts`, `lib/ai/reply.test.ts`, `lib/ai/mock.test.ts`):**
   - Validates `roll_dice` tool execution and schema errors.
   - Verifies `hasAssistantContent()` returns `true` for a `tool-roll_dice`-only reply (with no follow-up text).
   - Verifies `AI_MODEL=mock:dm` streams a `roll_dice` tool call plus one in-character line on roll prompts.
   - Verifies `ChatMessage` renders `tool-roll_dice` output, loading state, and error state.
5. **Component & end-to-end smoke tests:**
   - Vitest component tests for `DiceRoller`, `RollLog`, `InitiativeTracker`, `Chat` (`layout="embedded"`), `PromptForm` (`onNewChat`), and the `Prep / Play` header toggle (including preserving Prep chat state across Prep → Play → Prep).
   - Manual / browser smoke on `AI_MODEL=mock:dm` (signed out and signed in): start a Prep chat and save a character + NPC -> switch to Play -> add both + ad-hoc monsters -> roll initiative (batch + manual) -> advance turns, apply damage and a condition -> ask Subsidm to roll in the embedded Play drawer -> reload and verify persistence -> switch back to Prep and confirm the Prep chat is intact.

---

## Small-topic PR breakdown

PR 1 merges first. PRs 2 and 3 branch from PR 1 and own separate files so they can progress in parallel. PR 4 builds on PRs 1 and 2; PR 5 builds on PRs 1, 2, and 4; PR 6 wires Prep and Play together.

| PR | Topic | Owns | Depends on | Done when |
|---|---|---|---|---|
| **1** | Contracts, dice engine & encounter reducer | `lib/play/types.ts`, `lib/play/dice.ts`, `lib/play/encounter.ts`, unit tests | `main` | Parser, roller, tie-breaks, turn wrap, HP math, and 2024 conditions pass unit tests |
| **2** | Play-mode persistence & codecs | `lib/storage/types.ts` (`'encounter'`, `'roll'`), `lib/play/store.ts`, `lib/play/codec.ts`, `lib/play/browser-store.ts`, `lib/play/store-store.ts`, `app/actions/playActions.ts`, `components/play-session-provider.tsx`, `components/providers.tsx`, contract + Upstash codec tests | 1 | Browser, memory, and Upstash stores pass shared contract tests (including concurrent rolls, owner-checked `saveEncounter`, and numeric-string names); state survives reload |
| **3** | Chat `roll_dice` tool, persistence gate & inline roll view | `lib/play/tools.ts`, `lib/ai/reply.ts`, `app/api/chat/route.ts`, `lib/ai/prompts.ts`, `lib/ai/mock.ts`, `components/play/roll-result-view.tsx`, `components/chat-message.tsx`, `components/chat.tsx` (`onRoll` callback), tests | 1 | Asking Subsidm to roll on `AI_MODEL=mock:dm` calls `roll_dice`, renders die breakdown inline, persists even without follow-up text, and fires `onRoll` |
| **4** | Dice roller & roll log UI | `components/play/dice-roller.tsx`, `components/play/roll-log.tsx`, tests | 1, 2 | Quick dice buttons, Adv/Dis, freeform notation, modifier, and persisted roll log work with zero Radix coupling |
| **5** | Initiative tracker UI | `components/card-library-provider.tsx` (`useCardLibraryContext`), `components/play/initiative-tracker.tsx`, `components/play/combatant-row.tsx`, `components/play/add-combatant-form.tsx`, tests | 1, 2, 4 | Reads shared cards from context, adds saved or ad-hoc combatants, rolls/types initiative, reorders ties, advances rounds/turns, tracks optional HP & 2024 conditions, peeks linked cards |
| **6** | Prep / Play mode shell & embedded chat | `app/play/page.tsx`, `components/play/play-workspace.tsx`, `components/header.tsx`, `components/chat.tsx` (`layout="embedded"`), `components/chat-panel.tsx`, `components/prompt-form.tsx` (`onNewChat`), `lib/hooks/use-at-bottom.tsx`, Prep chat preservation provider, tests | 2, 3, 4, 5 | Header toggles cleanly between Prep and Play on desktop and mobile; Prep chat survives switching; embedded Play chat drawer stays container-scoped and appends `roll_dice` to roll log |

### Rules for parallel work

- Only PR 1 changes `lib/play/types.ts` contracts; downstream PRs request contract additions rather than editing inline.
- UI components in `components/play/*` use plain HTML + Tailwind utilities so the later themed UI redesign stays low-friction.
- Every PR runs `pnpm test`, `pnpm lint && pnpm format:check && pnpm type-check`, and `AI_MODEL=mock:dm pnpm build` before review.
