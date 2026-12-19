# Play mode: party overview, initiative and dice

Status: **Shipped**.

Play mode is the page a Dungeon Master keeps open at the table during a 2024 D&D session (SRD 5.2.1). Prep stays the page for brainstorming, generating cards and writing notes with the homunculus. Play serves the DM; nothing is shared with players yet.

Out of scope: player chat or sharing, encounters, a roll log, maps, tokens or grids, and the homunculus reading the board. Board access will be designed as tools the homunculus calls when needed, not sent with every message.

## What the DM gets

- **Prep / Play switch.** Prep is `/` and `/chat/[id]`; Play is `/play`.
- **One homunculus chat.** The same conversation and draft survive switching modes. Play opens it in a drawer with chat history for signed-in users.
- **Party overview.** Add saved character cards and edit HP and conditions in place. AC and max HP come from the card when present; otherwise the DM can enter them.
- **Initiative drawer.** Add party members and named monsters or NPCs; hide combatants for a future player view.
- **Dice roller.** Quick dice, modifiers, advantage and disadvantage, or expressions such as `2d6+3` and `4d6kh3`. It shows the last result only.

## Data shapes

Types, schemas and reducers live in [`lib/play/`](../lib/play/).

## Behavior rules

- The current turn is tracked by combatant ID, not array index.
- Sort initiative high to low, then by the DM-set order for ties. Unrolled combatants come last; the DM can reorder tied rows.
- Roll initiative with d20 plus the card's Dexterity modifier for party members or `initiativeBonus` for others. The DM can type a result.
- Next turn wraps to the first combatant and adds a round. Previous turn wraps backward; it cannot move before round one.
- Ending combat clears combatants and keeps party vitals.
- Damage uses temporary HP first and stops current HP at zero. Healing stops at max HP.
- Dice expressions accept sums of `NdS`, `kh`/`kl` keep rules and whole-number modifiers. Each term allows 1–100 dice and 2–1000 sides; keep count must be within the number rolled.
- Advantage and disadvantage apply only to a single d20. Browser rolls use `crypto.getRandomValues` with rejection sampling so each face is equally likely; tests use fixed rolls.

## Storage

The board is parsed with Zod and saved in localStorage under `subsidm:play`, signed in or out. Unreadable data starts an empty board. A party member whose card is missing from the current library is hidden from the view but kept in storage.

## Homunculus chat

- `HomunculusChatProvider` owns one conversation and draft above the routes, so navigating between Prep and Play does not reset them.
- `/chat/[id]` opens a saved conversation; New Chat resets the provider and goes to `/`.
- `HomunculusChat` renders as a page in Prep and a drawer in Play. The homunculus does not read the board.

## UI

Play components live in `components/play/`. On desktop, the party overview sits beside the dice roller; the initiative drawer overlays the top and chat slides in from the right. On mobile, the page is one column and each drawer covers the screen.

## Delivery

All six layers shipped in stacked PRs.

| Layer | Adds | Done when | Status |
| --- | --- | --- | --- |
| 1 | Optional `armorClass` and `maxHp` on character cards | Old saved cards still parse; the mock character card shows AC and HP | Done ([#29](https://github.com/KimboTodd/subsidm/pull/29)) |
| 2 | `lib/play/`: types, dice, vitals, initiative and board schema | Unit tests cover dice, HP math, tie order, turn wrap and turn kept across add/remove | Done ([#30](https://github.com/KimboTodd/subsidm/pull/30)) |
| 3 | Shared chat provider, `/play`, Prep / Play switch and chat drawer | Conversation and draft survive switching modes; New Chat starts fresh | Done ([#31](https://github.com/KimboTodd/subsidm/pull/31)) |
| 4 | Board provider, localStorage and party overview | Party, HP and conditions survive reload | Done ([#32](https://github.com/KimboTodd/subsidm/pull/32)) |
| 5 | Dice roller | Quick dice, modifiers, expressions and errors work in the browser | Done ([#33](https://github.com/KimboTodd/subsidm/pull/33)) |
| 6 | Initiative drawer | Add combatants, roll or type initiative, reorder ties, advance turns and end combat | Done ([#34](https://github.com/KimboTodd/subsidm/pull/34)) |
| Review fixes | Follow-up fixes to play mode | Shipped | Done ([#36](https://github.com/KimboTodd/subsidm/pull/36), [#41](https://github.com/KimboTodd/subsidm/pull/41)) |

## Known gaps

- A failed card load retries three times, then shows **Retry**. The party stays saved.
- Monster and NPC HP appears in initiative but cannot be edited there.
- The chat and draft survive switching modes, but not a hard reload.
- Signed-in chat history was covered only by automated tests; GitHub OAuth and Upstash keys were unavailable for browser testing.
- The board is saved per browser; saving it to the account is Proposed in [features.md](features.md).
