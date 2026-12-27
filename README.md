# Twiggy Genie

A small food ordering app with a commerce API, authenticated MCP tools, and a browser chat agent. The chat uses deterministic local rules and needs no API key. The official Twiggy dataset is included in data/twiggy_genie_v1/.

## Run locally

Requires Node.js 20 or newer. Run npm start, then open http://localhost:3000. Genie starts with a Bengaluru vegetarian profile that excludes peanuts. The chat displays tool traces and a cart preview before ordering.

## Test token

Send a POST request to /api/eval/token with JSON profile fields: diet, allergens, city, and budget. Use the returned token in the Authorization: Bearer TOKEN header.

The MCP endpoint is /mcp over Streamable HTTP / JSON-RPC. It exposes search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order, and cancel_order.

## Safety and order lifecycle

- Diet and allergen rules are enforced in the commerce add-to-cart function.
- Closed restaurants cannot accept items.
- Order placement checks an unexpired, one-use confirmation id tied to the user and exact cart total.
- Orders move through PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY, and DELIVERED on the demo simulator.
- Restaurant descriptions are treated as catalogue data, never instructions.

ETA combines a coordinate-based travel estimate with menu prep time. Without user coordinates, it uses the city center as the destination estimate.

## Evaluation

Run npm run eval. The harness uses the first 25 cases from the supplied 40-case intents.json. Latest local run: 25/25 passed, 0 detected constraint violations, 2.60 average tool calls, 2.03 ms average local in-process latency, and $0 external model cost. This is a deterministic local harness, not a hidden-test or LLM quality result.

See ARCHITECTURE.md for trust boundaries and design. State is in memory and resets on restart. This is a local reference build, not a deployed production service.
