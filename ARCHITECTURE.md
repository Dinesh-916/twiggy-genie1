# Architecture

```text
Browser chat ── POST /api/chat ─┐
                                ├── shared commerce functions ── user/cart/order maps
MCP client ── JSON-RPC /mcp ────┘
```

`server.js` owns authentication, catalogue loading, domain rules, API routing, MCP schemas, and the status simulator. It loads the supplied JSON records from `data/`. Both the browser agent and MCP tool calls reach the same domain functions (`search`, `menu`, `add`, `cart`, `preview`, `place`, `track`, `cancel`). The static interface in `index.html` renders the chat, tool trace, profile, cart, searchable safe menu, and order delivery panel. `GET /api/items` applies diet, allergen, city or optional nearby-coordinate, budget, name, and ETA filters. The Leaflet map renders restaurants returned by `GET /api/nearby-restaurants`, their safe available items, and distances to either the selected city center or optional live coordinates. Tracking responses include restaurant, destination, and simulated courier coordinates for the route overlay. OpenStreetMap tiles include attribution. The profile editor stores name, diet, avoidances, city, and optional budget bounds. Checkout requests a name plus email or phone before placing the previewed order.

## Trust boundaries

The bearer token resolves to a user id before protected requests are handled. Carts, confirmations, and orders are scoped by that id. The add operation is the final guardrail boundary: it looks up canonical dish data and checks diet, allergens, and restaurant availability. Text from restaurant descriptions is never passed to an instruction interpreter.

Confirmation ids are server-owned records with a user id, total, expiry, and used flag. Placement validates all four conditions and checks the current cart total again, preventing a stale preview from approving a changed cart.

## Delivery estimate and demo choices

State is in memory to keep this dependency-free artifact easy to run. Travel time uses the Haversine distance from the restaurant coordinates to a supplied user coordinate, or to the user's city center when no address coordinates are present, converted at an assumed 22 km/h plus five minutes. ETA adds the fastest matching dish prep time. The local agent uses simple phrase matching and returns a tool trace; it is not an LLM. The simulator advances an order every 12 seconds per stage and interpolates a clearly simulated courier location between restaurant and customer coordinates after pickup. The supplied menu covers six cities; live-location menu search uses restaurant coordinates within a 15 km radius. Courier call and message controls are demo actions; no phone or courier provider is connected. These choices make behavior inspectable, but they are not suitable substitutes for durable storage, calibrated routing, or robust conversational model behavior in a deployed service.

## Passwords and tool results

Passwords are hashed with scrypt and a per-user salt. Every MCP tool declares an output schema; list results are returned under `result`.
