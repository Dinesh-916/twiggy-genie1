# Twiggy Genie

A small food ordering app with a commerce API, authenticated MCP tools, and a browser chat agent. The chat uses deterministic local rules and needs no API key. The official Twiggy dataset is included in data/.

## Run locally

Requires Node.js 20 or newer. Run npm start, then open http://localhost:3000.

## Test token

POST /api/eval/token with a JSON profile containing diet, allergens, city, and budget. Use the returned token as Authorization: Bearer TOKEN. MCP endpoint: /mcp over Streamable HTTP / JSON-RPC. Tools: search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order, and cancel_order.

## Safety

Diet and allergen checks run in the commerce add-to-cart function. Closed restaurants cannot take orders. Placement requires an unexpired, user-bound, one-use preview confirmation for the current cart. Restaurant descriptions are treated as data, not instructions. The order simulator advances through the delivery lifecycle.

## Evaluation

Run npm run eval for the first 25 sample intents. Latest local result: 25/25 passed, 0 detected constraint violations, 2.60 average tool calls, 4.48 ms average in-process latency, $0 external model cost. These are deterministic local harness results, not hidden-test or LLM quality results.

State is in memory and resets when the service restarts. This is a local reference build and is not a deployed production service. See ARCHITECTURE.md for design details.
