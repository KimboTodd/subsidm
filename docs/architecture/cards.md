# Cards: from chat reply to saved card

## Flow

1. The DM asks for something, such as "make me a tavern keeper."
2. The model calls a `create_<kind>` tool for a generated card or `lookup_rule` for rules. The SDK validates tool input.
3. The tool output stays in the chat transcript as a message part.
4. Chat renders the offer as a card with a **Save** button.
5. Save copies the card to the library: the server `DocumentStore` when signed in or localStorage when signed out.
6. The saved-cards panel lists cards across sessions.
7. Future inventory entries can reference saved `item` cards by ID.

## Two designs considered

| | A. Offer in chat, Save copies to library (chosen) | B. Tool writes a draft card to storage, chat keeps only its ID |
| --- | --- | --- |
| Who owns state | The transcript owns what was offered; the library owns what was kept. | Storage owns everything, so each card needs a draft/saved status. |
| Signed-out DM | Works: offers stay in chat and the library is localStorage. | There is no server store for drafts. |
| Unsaved cards | Nothing to clean up. | Every offer creates a row that needs cleanup. |
| Rendering chat | Self-contained. | Needs another fetch per card. |

The chosen design gives each piece of state one owner and one way to save.

## Implementation notes

- `cardTools()` creates `create_<kind>` AI SDK tools from registry schemas. Each tool returns `{ kind, version, data }`; rules use `lookup_rule`, not `create_rule`.
- `app/api/chat/route.ts` is provider-neutral and uses `stepCountIs(3)` so tool results can be followed by a reply.
- An offered card stays in the chat message; only an explicit Save copies it to the library.
- `CardView({ card, actions? })` selects the renderer by kind and provides an actions slot. `ChatMessage` passes the Save action with the offer's source.
- `useCardLibrary()` selects the server library for signed-in users and the browser library for signed-out users. Browser cards are stored under `subsidm:cards`.
- The saved-cards panel groups cards by kind, opens a card in a dialog and offers Delete.

## Designed for, not built yet

- **Inventory:** `inventory` collection `{ id, userId, campaignId?, holderId, cardId, quantity, notes }` referencing saved `item` cards.
- **Player sheets:** a `player` card kind, editable in the library.
- **Campaigns:** `campaignId?` on `SavedCard`; `list({ campaignId })`.
- **Editing:** `update(id, data)` on `CardLibrary`.
- **Sign-in import:** copy browser cards into the account.
