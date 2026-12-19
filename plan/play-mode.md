# Play mode: party overview, initiative and dice

Status: **Shipped**.

Play mode is the page a Dungeon Master keeps open at the table during a 2024 D&D session (SRD 5.2.1). Prep stays the page for brainstorming, generating cards and writing notes with the homunculus. The players sit at the same table and use real dice, so play mode serves the DM only. Nothing in it is shared with players yet.

Out of scope for this release: chat or sharing with players, encounters, a roll log, maps, tokens or grids, and the homunculus reading the board. Board access will be designed separately as tools the homunculus calls when it needs them, so the board isn't sent with every message. Those tools will reach the live board and everything the DM has saved for the game.

## What the DM gets

- **Prep / Play switch in the header.** Prep is `/` and `/chat/[id]`. Play is `/play`.
- **One homunculus chat everywhere.** One reusable chat component holds one conversation. Prep shows it full page. On Play, a floating button at the bottom right opens it in a drawer on the right, with chat history for signed-in users. Switching modes keeps the conversation, any reply still streaming and the unsent draft.
- **Party overview.** The DM adds saved character cards to the party. Each one shows as a compact summary: name, species, class and level, AC, HP, conditions and Concentration. HP and conditions are edited in place. Selecting a summary opens the full card. The summary is one reusable component, so a future player app can show a player's own character and the rest of the party with it.
- **Initiative drawer.** A drawer slides down from the top of the Play page during combat and closes away the rest of the time. It ranks the party and any monsters or NPCs the DM adds by name. Those can be marked hidden for a future player view.
- **Dice roller.** An optional roller for the DM: quick dice, a modifier, advantage and disadvantage, and expressions such as `2d6+3` or `4d6kh3`. It shows the last result only. There is no log and nothing is shared.

## Data shapes

All play types live in `lib/play/` and are parsed with Zod where they are read from localStorage.

```ts
export const SRD_CONDITIONS = [
  'blinded', 'charmed', 'deafened', 'frightened', 'grappled',
  'incapacitated', 'invisible', 'paralyzed', 'petrified', 'poisoned',
  'prone', 'restrained', 'stunned', 'unconscious',
] as const;
export type SrdCondition = (typeof SRD_CONDITIONS)[number];

// Exhaustion is a level, not a flag, so it is its own field.
export type ExhaustionLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Vitals {
  hp: { current: number; max: number; temp: number } | null;
  ac: number | null;
  conditions: SrdCondition[];
  exhaustion: ExhaustionLevel;
  concentrating: boolean;
}

export interface PartyMember {
  cardId: CardId;  // a saved character card; name, class and abilities come from the card
  vitals: Vitals;  // AC and max HP start from the card when it has them
}

interface CombatantBase {
  id: string;          // crypto.randomUUID()
  initiative: number | null;
  order: number;       // DM-set order among tied initiatives
}
export type Combatant =
  | (CombatantBase & { kind: 'party'; cardId: CardId })  // vitals live on the PartyMember
  | (CombatantBase & {
      kind: 'other';
      name: string;
      initiativeBonus: number;
      hidden: boolean;
      vitals: Vitals;
    });

export interface Combat {
  round: number;              // starts at 1
  turn: string | null;        // id of the combatant whose turn it is
  combatants: Combatant[];
}

export interface Board {
  version: 1;
  party: PartyMember[];
  combat: Combat | null;      // null when no combat is running
}
```

- The current turn is tracked by combatant id, not by index, so adding or removing a combatant mid-round never moves the turn.
- Order: initiative high to low, then `order`. Combatants without an initiative come last. The SRD has the DM settle ties, so the drawer offers up and down controls on tied rows rather than a fixed rule.
- Rolling initiative uses d20 plus the Dexterity modifier from the card for party members, and d20 plus `initiativeBonus` for others. The DM can also type a number.
- Next turn past the last combatant moves to the first one and adds a round. Previous turn does the reverse.
- End combat sets `combat` to `null`. Party vitals stay. Others are discarded.
- Damage takes temporary HP first, and current HP stops at 0. Healing stops at max.

### Dice

```ts
export type RollMode = 'normal' | 'advantage' | 'disadvantage';

export interface DiceTerm { count: number; sides: number; keep?: { which: 'highest' | 'lowest'; count: number } }
export interface DiceExpression { terms: DiceTerm[]; modifier: number }

export function parseDice(input: string): { ok: true; expression: DiceExpression } | { ok: false; error: string };
export function rollDice(expression: DiceExpression, mode: RollMode, random: (sides: number) => number): RollResult;
```

- The parser accepts sums of `NdS`, `NdSkhK`, `NdSklK` and whole-number modifiers, with limits of 1–100 dice and 2–1000 sides per term.
- Advantage and disadvantage apply to a single d20 term.
- The result lists every die, whether it was kept, the modifier and the total. A natural 20 or 1 on a kept d20 is marked but not given any rule meaning.
- In the browser, `random` uses `crypto.getRandomValues` with rejection sampling so every face is equally likely. Tests pass a fixed sequence.

### Character cards

`armorClass` and `maxHp` become optional fields on the character card, at the same schema version. Older saved cards still parse, and new cards from the homunculus include them. When a card has no value, the party summary lets the DM type it into `vitals`.

NPC cards stay roleplay cards (role, personality, motivation, secret, voice). If the DM adds an NPC to initiative, it joins as a named combatant whose vitals are typed in.

## Storage

The board is saved in localStorage under `subsidm:play`, signed in or not, and read back through the Zod schema. An unreadable board resets to an empty one. The DM runs the table from one device, so v1 skips server sync. A party member whose card was deleted is dropped from the board when it loads.

## Homunculus chat

- A `HomunculusChatProvider` in `components/providers.tsx` owns the conversation: an AI SDK `Chat` instance (`useChat({ chat })`) and the draft input. Because it sits above the routes, navigating between Prep and Play doesn't reset it.
- `/chat/[id]` opens that saved conversation in the provider. New Chat resets the provider and goes to `/`. That replaces today's `window.location.reload()`.
- One `HomunculusChat` component renders the conversation with `layout: 'page' | 'drawer'`. The Prep pages use `page`. The Play drawer uses `drawer`, which scrolls inside its own container instead of the window.
- Chat requests are unchanged. The homunculus does not read the board in this release.

## UI

Play components live in `components/play/` and use plain HTML elements and Tailwind, not Radix or shadcn primitives. That way a later themed redesign can swap the visuals without touching state.

- **Desktop:** the party overview fills the page, with the dice roller beside it. The initiative drawer slides down over the top, and the homunculus drawer slides in from the right.
- **Mobile:** one column. The initiative drawer covers the top of the screen and the homunculus drawer covers the full screen.

## Delivery

All six layers shipped in stacked PRs.

| Layer | Adds | Done when | Status |
|---|---|---|---|
| 1 | Optional `armorClass` and `maxHp` on character cards, fixture, card view, prompt | old saved cards still parse; the mock character card shows AC and HP | Done ([#29](https://github.com/KimboTodd/subsidm/pull/29)) |
| 2 | `lib/play/`: types, dice parser and roller, vitals math, initiative reducer, board schema | unit tests cover parsing, keep and drop, advantage, HP math, tie order, turn wrap and turn kept across add and remove | Done ([#30](https://github.com/KimboTodd/subsidm/pull/30)) |
| 3 | `HomunculusChatProvider`, one `HomunculusChat` component, `/play` route, header Prep / Play switch, floating button and right drawer with history | a conversation and its draft survive Prep → Play → Prep; New Chat starts fresh from any page | Done ([#31](https://github.com/KimboTodd/subsidm/pull/31)) |
| 4 | Board provider with localStorage, party overview, reusable character summary | party, HP and conditions survive reload | Done ([#32](https://github.com/KimboTodd/subsidm/pull/32)) |
| 5 | Dice roller | quick dice, modifier, advantage, expressions and errors work in the browser | Done ([#33](https://github.com/KimboTodd/subsidm/pull/33)) |
| 6 | Initiative drawer | add party and others, roll or type initiative, reorder ties, next and previous turn, hidden flag, end combat | Done ([#34](https://github.com/KimboTodd/subsidm/pull/34)) |

## Verification

Each PR runs `pnpm test`, `pnpm lint`, `pnpm format:check`, `pnpm type-check` and `AI_MODEL=mock:dm pnpm build`.

The final browser check runs signed out on the mock model:

1. Generate and save a character in Prep, then leave a draft in the chat.
2. Switch to Play, add the character to the party, change HP and add a condition.
3. Roll `4d6kh3` and a d20 with advantage.
4. Open the initiative drawer, add a hidden monster, roll initiative and advance past a round.
5. Open the homunculus drawer and ask for a quick name.
6. Leave an unsent draft, then switch to Prep and confirm the conversation and draft are intact.
7. Switch back to Play, reload and confirm the board is still there.

## Known gaps

- Monster and NPC HP shows in the initiative drawer but can't be edited there.
- The homunculus chat and draft survive switching between Prep and Play, but not a hard reload.
- Signed-in chat history was covered only by automated tests. GitHub OAuth and Upstash keys weren't available for browser testing.
- The board and chat don't sync across browser tabs. That's out of scope: one DM uses one tab.
- Review fixes are pending in [#36](https://github.com/KimboTodd/subsidm/pull/36).
