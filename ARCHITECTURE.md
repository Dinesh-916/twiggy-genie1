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
