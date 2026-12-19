# Play mode: party overview, initiative and dice

Play mode is the page a Dungeon Master keeps open at the table during a 2024 D&D session (SRD 5.2.1). Prep stays the page for brainstorming, generating cards and writing notes with the homunculus. Play serves the DM; nothing is shared with players yet.

Out of scope: player chat or sharing, encounters, a roll log, maps, tokens or grids, and the homunculus reading the board. Board access will be designed as tools the homunculus calls when needed, not sent with every message.

## What the DM gets

- **Prep / Play switch:** Prep is `/` and `/chat/[id]`; Play is `/play`.
- **Shared homunculus chat:** The conversation and draft survive switching modes. Play opens the chat in a drawer.
- **Party overview:** Add saved character cards and edit HP and conditions. AC and max HP come from the card when present; otherwise the DM can enter them.
- **Initiative and dice:** Track party members, monsters and NPCs; roll dice, modifiers, advantage, disadvantage and expressions.

## Data shapes

Types, schemas and reducers live in [`lib/play/`](../../lib/play/).

## Storage

The board is parsed with Zod and stored in localStorage under `subsidm:play`. The provider persists the raw board and exposes a view pruned to characters in the current library, so missing party cards stay stored. Unreadable data starts an empty board.

## Homunculus chat

- `HomunculusChatProvider` owns one conversation and draft above the routes, so navigating between Prep and Play does not reset them.
- `/chat/[id]` opens a saved conversation; New Chat resets the provider and goes to `/`.
- `HomunculusChat` renders as a page in Prep and a drawer in Play. The homunculus does not read the board.

## UI

Play components live in `components/play/`. On desktop, the party overview sits beside the dice roller, the initiative drawer overlays the top and chat slides in from the right. On mobile, the page is one column and each drawer covers the screen.

## Known limits

- The shared chat and draft survive switching modes, but not a hard reload.
- The board is saved per browser; saving it to the account is Proposed in [features.md](../../plan/features.md).
- Card library loading retries three times, then shows **Retry**; the party remains stored.
