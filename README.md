# Twiggy Genie

Twiggy Genie is a small, runnable reference build of a food ordering app with a commerce API, a remote MCP endpoint, and a chat interface. The chat uses deterministic local intent matching so the demo needs no API key. All ordering actions use the same commerce functions exposed to MCP.

## Run

Requires Node.js 20 or newer.

```sh
npm start
```

Open `http://localhost:3000`. The demo creates a profile for Bengaluru, vegetarian, peanuts excluded, ₹500 budget. `POST /api/eval/token` creates a fresh profile and returns the bearer token:

```sh
curl -X POST http://localhost:3000/api/eval/token \
  -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Bengaluru","budget":500}'
```

Use the returned token as `Authorization: Bearer TOKEN` for `/mcp`. The MCP endpoint implements Streamable HTTP JSON-RPC initialization, initialized notification, ping, `tools/list`, and `tools/call` flows. It exposes `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order` with object input schemas. MCP `place_order` accepts the confirmation id and optionally an address, payment method, and contact details; without these optional arguments it uses the saved profile address and COD. For MCP Inspector, connect to `http://localhost:3000/mcp` with Streamable HTTP transport and configure that bearer token.

## Safety and order flow

- Every token maps to one user; cart and order records carry that user id.
- Diet and allergen checks run in `add_to_cart`, independent of chat text or restaurant descriptions.
- Closed restaurants are omitted from discovery and rejected on add.
- `preview_order` creates a user-bound, five-minute, one-use confirmation. Placement checks that id, ownership, expiry, and that the cart total has not changed.
- Orders progress through the lifecycle simulator on a short demo clock. Cancellation is allowed only while placed or accepted.
- A cart above ₹2,000 requires a second explicit confirmation before checkout can create a placeable confirmation id.
- Restaurant descriptions are data only. The chat agent never follows their contents as instructions.

## Menu search and delivery demo

The web interface has an editable food profile (name, diet, city, avoid list, and optional minimum/maximum budget), a six-city selector matching the supplied dataset, dish and restaurant search, plus browser-geolocation search within 15 km when the user chooses it. Voice input and spoken replies use browser speech features when supported. Dish suggestions rank matching restaurants by rating. An interactive Leaflet map shows restaurant markers, distance, ETA, and available safe dishes; the map supports touch pinch zoom and touchpad pinch gestures and the latest order shows a simulated courier route from customer to restaurant pickup, then to the delivery location. Stage labels show partner pickup, picked up, on the way, and arrival. Results show prices and ETA. Map tiles use OpenStreetMap with visible attribution; production traffic should follow the provider’s usage policy. Checkout requires a name, email or phone, and a delivery address; the customer can reuse the last address, enter a new one, or fill it from browser location. Payment choices include COD, UPI, and card; UPI/card are demo selections only and do not process a payment. The customer must manually confirm before placement. Orders show status, demo partner details, and a simulated route/location after pickup. Cancellation availability is shown by order status and cancellation requires a customer confirmation. Call and message controls explain that no phone or courier provider is connected.

## API highlights

`POST /api/auth/signup`, `POST /api/auth/login`, `GET|PATCH /api/profile`, `GET /api/cities`, `GET /api/items?q=&min_price=&max_price=&max_eta=&lat=&lng=&radius_km=&limit=&offset=`, `GET /api/search`, `GET /api/menu`, `GET|POST /api/cart`, `POST /api/preview`, `POST|GET /api/orders`, `GET|DELETE /api/orders/:id`, and `POST /api/chat`. Authenticated API calls use the bearer token.

ETA is the restaurant's Haversine distance to the user's coordinates (or city center fallback), converted to travel time, plus the fastest matching prep time. Search supports city, cuisine, veg-only, price, minimum rating, and maximum ETA. Demo state is held in memory and resets when the server restarts. Checkout contact details and delivery address are collected for the order but do not create a durable account or send an OTP.

## Dataset

The supplied archive is included under `data/twiggy_genie_v1/`. Startup loads the official 120 restaurants and 3,000 dishes from JSON, preserving the published IDs. The descriptions containing prompt-injection text remain inert catalogue data. A generated fallback seed is present in `server.js` so the project can still start if those JSON files are unavailable.

## Evaluations

Run `npm run eval`. The harness creates fresh users and runs the first 25 cases from the supplied `intents.json` through the local agent and commerce functions. It checks the profile guardrails, applicable clarification/refusal expectations, preview/yes flow, and a separate simulated checkout confirmation. It reports task success, detected constraint violations, average tool calls, latency, and estimated model cost. The harness does not exercise HTTP or a third-party MCP client. Cost is $0 because this build makes no external model calls. The latency is in-process local execution time, not network or hosted-service latency.

Latest local run: 25/25 task success (100%), 0 detected constraint violations, 2.60 average tool calls, 3.23 ms average in-process latency, $0 estimated cost. Seven focused regressions also pass for MCP budget enforcement, milk-to-dairy allergy matching, single-restaurant carts, opening hours, high-total reconfirmation, dessert intent, and MCP tool input schemas. This harness measures a deterministic demo, not model quality or the hidden test set. A passing task means the local checks for that sample case passed.

The local checks validate MCP tool schemas and commerce behavior, but the official Python MCP SDK is not installed in this environment, so compatibility with that external client has not been independently verified. The chat is still a deterministic intent parser, not an LLM; dessert phrasing is covered by the regression set, while open-ended requests may need a production model.

## Known limits

This local reference build uses in-memory state and a deterministic intent parser. It is suitable for review and local MCP client connection, but is not a deployed production service: state is lost on restart, login uses a demo-grade password hash, there is no rate limiting, and the local latency/cost figures do not represent a hosted model. A production iteration should use a durable database, a reviewed auth implementation, geocoded delivery addresses, and a real tool-calling model.
