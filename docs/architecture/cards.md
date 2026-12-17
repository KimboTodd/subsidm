# Cards: from chat reply to saved card

## Flow

1. The DM asks for something ("make me a tavern keeper").
2. The model calls a `create_<kind>` tool for generated cards or `lookup_rule` for rules. The SDK validates the tool's input.
3. The tool output (the **offer**) is stored in the chat message, like any other message part.
4. Chat renders the offer as a card with a **Save** button.
5. Save copies the card into the **library**: the server `DocumentStore` when signed in, or localStorage when signed out.
6. The library panel lists saved cards from session to session.
7. Later, inventory entries reference saved `item` cards by id.

## Two designs considered

| | A. Offer in chat, save copies to library (chosen) | B. Tool writes a draft card to storage, chat keeps only its id |
|---|---|---|
| Who owns state | Transcript owns what was offered (fixed). Library owns what was kept (editable, referenced by inventory). | Storage owns everything, so each card carries a draft/saved status. |
| Signed-out DM | Works: the offer is in the message, the library is localStorage. | No server store to write to. |
| Unsaved cards | Nothing to clean up. | A row for every card ever offered; needs cleanup. |
| Rendering chat | Self-contained. | Needs a second fetch per card. |

A gives each piece of state one owner and one way to save.

## Contracts (PR 1; everything else builds against these)

`lib/cards/types.ts`
```ts
import { z } from 'zod'

export interface CardType<K extends string = string, S extends z.ZodType = z.ZodType> {
  kind: K                         // stable, stored: 'character'
  label: string                   // 'Character'
  version: number                 // bump when the schema changes
  description: string             // tool description for the model
  createTool?: boolean            // defaults to true
  schema: S                       // stored data; also the input of create_<kind>
  title(data: z.infer<S>): string // card heading and list label
  toText(data: z.infer<S>): string // plain-text body for copying a card
}

export interface Card<D = unknown> { kind: string; version: number; data: D }

export interface CardSource { chatId: string; messageId: string; toolCallId: string }

export interface SavedCard<D = unknown> extends Card<D> {
  id: string
  userId: string                  // 'local' in the browser
  title: string
  source?: CardSource             // where it was offered; lets chat show "Saved"
  createdAt: number
  updatedAt: number
}
```

`lib/cards/registry.ts`
```ts
export const cardTypes = [characterCard, npcCard, namesCard, locationCard, itemCard, ruleCard] as const
export function getCardType(kind: string): CardType | undefined
export function parseCard(card: Card): { ok: true; card: Card } | { ok: false; error: string } // never throws
export function isCardToolPart(part: UIMessage['parts'][number]): part is ToolUIPart
export function cardFromToolPart(part: UIMessage['parts'][number]): ParsedCard | null // only for state 'output-available'
```

`lib/cards/kinds/<kind>.ts`: one file per kind (schema + `CardType`).
- Add a kind: new file plus one line in `cardTypes`.
- Remove a kind: delete the line. Saved cards of that kind show the fallback view; nothing crashes.

`lib/cards/fixtures.ts`: one valid sample per kind, shared by tests, the mock model and the UI.

`lib/cards/library.ts`
```ts
export interface CardLibrary {
  list(): Promise<SavedCard[]>
  save(card: Card, source?: CardSource): Promise<SavedCard>
  remove(id: string): Promise<void>
}
```

Generation tools use `create_${kind}` and `tool-create_${kind}` message parts.
`isCardToolPart` also recognizes `tool-lookup_rule`. A lookup with no results
returns `{ found: false, query }`, which does not render a card or a fallback.

### Skateboard schemas (2024 terms: species, background)

- **character:** name, species, class, level, alignment, background, bio, appearance, abilities (6 scores; modifiers derived, not stored), skills[], equipment[], spells[].
- **npc:** name, role, appearance, personality, motivation, secret?, voice?
- **names:** theme, names[{ name, note? }].
- **location:** name, type, description, senses[], features[], hooks[].
- **item:** name, category (weapon | armor | gear | consumable | treasure | magic), rarity?, description, properties[], cost?, weight?. Shaped so inventory can reference it later.
- **rule:** query and one to four SRD passages with attribution. `lookup_rule`
  offers it through the same registry and library. It has no `create_rule` tool.

## Workstreams

PR 1 merges first. PRs 2, 3 and 4 each branch from PR 1, own separate files and run in parallel. PR 5 joins them.

| PR | Owns | Depends on | Done when |
|---|---|---|---|
| 1 Contracts | `lib/cards/` types, registry, kinds, fixtures, library interface; `zod` dependency | main | every fixture parses; registry unit tests |
| 2 Generation | `lib/cards/tools.ts`, `app/api/chat/route.ts`, `lib/ai/prompts.ts`, `lib/ai/mock.ts` | 1 | mock streams a tool call plus a short in-character line; prompt no longer asks for JSON |
| 3 Card UI | `components/cards/*`, `components/chat-message.tsx` | 1 | each fixture renders; unknown or invalid card shows the fallback; actions slot exists |
| 4 Library | `card` collection, `app/actions/cardActions.ts`, server and browser libraries, `useCardLibrary`, saved-cards panel | 1 | save, list and remove with owner checks; localStorage when signed out; cards still there after reload |
| 5 Wire-up | Save button on chat cards; remove Save Character, JSON parsing, `lib/Character.ts`, `saveLocalCharacter`, `app/actions/characterActions.ts` and the `character` collection | 2, 3, 4 | on the mock: ask, card, save, reload, card is in the panel |

**PR 2, generation**
- `cardTools(): ToolSet` from the registry: `tool({ description, inputSchema: schema, execute: data => ({ kind, version, data }) })`.
- `streamText({ tools, stopWhen: stepCountIs(2) })`, so the homunculus adds a line after the card.
- Chat is persisted when the reply has text or a tool output (today it needs text).
- Mock: `character`, `npc`, `item`, `names`, `location` prompts emit a tool call with the fixture. The follow-up step returns an in-character line. `broken` emits input that fails the schema.

**PR 3, card UI**
- `CardView({ card, actions?: ReactNode })`, with renderers keyed by kind and a `FallbackCard`.
- Streaming input shows a skeleton. A tool error shows an in-character error line.
- `ChatMessage` gets `cardActions?: (card: Card, source: { messageId: string; toolCallId: string }) => ReactNode`.
- `SaveCardButton` adds `chatId` to the source before saving.

**PR 4, library**
- Server actions use `auth()` and `store` with collection `card`, with the same owner checks as chats.
- Browser key: `subsidm:cards`. `useCardLibrary()` picks server or browser by session.
- Old saved characters are dropped (no real data yet): no migration from the `character` collection or the `characters` localStorage key.
- Panel: a Cards section in the sidebar, grouped by kind. Each card has Delete and opens in a dialog. Shown signed in or out.

## Rules for parallel work

- Only PR 1 changes the contracts. A stream that needs a contract change asks for it rather than editing inline.
- Each file has one owning PR (table above).
- Every stream tests with the fixtures and `AI_MODEL=mock:dm`, so no tokens are spent.

## Designed for, not built yet

- **Inventory:** `inventory` collection `{ id, userId, campaignId?, holderId, cardId, quantity, notes }` referencing saved `item` cards.
- **Player sheets:** a `player` card kind, editable in the library.
- **Campaigns:** `campaignId?` on `SavedCard`; `list({ campaignId })`.
- **Editing:** `update(id, data)` on `CardLibrary`.
- **Sign-in import:** copy browser cards into the account.

## Sequencing

- The dependency-refresh PR lands first. Its formatting commit touches every file, so branches started before it would conflict everywhere.
- The Bedrock/Nova PR only touches `lib/ai/model.ts` and can run alongside. Check that Nova streams tool calls before making it the default.
