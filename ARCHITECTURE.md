# Architecture

```text
Browser -> /api/chat -> llm.js (AI agent) -- MCP over HTTP --> /mcp -> server.js rules -> SQLite (store.js)
Claude / Cursor / Inspector ----------------------------------> /mcp
Browser menu, cart, checkout ---------------------------------> /api/* -> server.js rules
```

## Guardrails in code
Diet, allergens, budget, opening hours and one restaurant per cart are enforced by the functions both MCP and the
web API call. Preview and placing re-check them. Profile input is validated and bad values are refused.
Restaurant descriptions are stripped from search results, so they never reach the model.

## Why the confirmation id lives in code
A prompt can be ignored or overridden. `place_order` needs a server-issued id that belongs to one user, expires in
5 minutes and works once. Genie's model is never given `place_order`; the person ticks a box and presses the button.
Over ₹2,000 needs a second confirmation, which the model cannot supply.

## Ask or act
The model is told to ask one question only when different answers would give a different order.

## Storage
The server works on in-memory maps and writes changed records to SQLite (users, tokens, carts, confirmations,
orders). Passwords use scrypt with a salt; only hashes of tokens are stored. This suits one server instance.

## Streaming and tracking
Chat streams each tool call as it runs, then the reply. Order status is pushed over server-sent events.

## Data model

Each table stores one JSON record per key.

| Table | Key | Main fields |
|---|---|---|
| users | user id | email, password hash, address, city, diet, allergens, budget |
| tokens | SHA-256 of token | user id |
| carts | user id | dish id, name, restaurant id, quantity, unit price |
| confirmations | confirmation id | user id, cart fingerprint, total, expiry, used |
| orders | order id | user id, items, total, status, address, payment method |

Restaurants and dishes are read from `data/*.json` at start.

## Trade-offs

- SQLite and one instance: simple to run, but data needs a persistent disk and it does not scale out.
- JSON records instead of columns: quick to build, but the database cannot enforce relations.
- Keyword-rule fallback: the site works without a model, with limited language understanding.
- An outside MCP client can preview and place without asking its user; the server cannot see the person.
