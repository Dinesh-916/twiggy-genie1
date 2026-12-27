# Twiggy Genie

Food ordering through a web app or any MCP client. Node.js with no npm dependencies, SQLite, plain HTML.

## Test login

Email `demo@twiggy.test`, password `twiggy-demo-123` (vegetarian, peanut allergy, Bengaluru, budget ₹500).
This is a shared public demo account. You can also sign up.

## Feature status

| Item | Status |
|---|---|
| M1 Auth and profile | Done: sign up, log in, diet, allergens, address, budget |
| M2 Commerce API | Done: search, menu, cart, order lifecycle, opening hours |
| M3 MCP server | Done: tools with input and output schemas, per-user token. Tested with the official Python client, not with Claude Desktop |
| M4 Genie agent | Partial: LLM agent needs the `LLM_*` variables and is not evaluated with a real model; keyword rules otherwise |
| M5 Guardrails | Done in code, covered by tests |
| M6 Evals | Partial: 25 intents run with keyword rules; no LLM results yet |
| G1 Streaming | Partial: tool calls stream, reply text does not |
| G2 Preference memory | Partial: `order_history` tool, LLM only |
| G3 Live tracking | Done: server-sent events |
| Voice | Present, not tested |
| Group orders | Not built |

## AI usage log

- AI coding assistants were used throughout.
- Claude (Anthropic) wrote or changed: MCP result schemas, the LLM agent, SQLite storage, streaming and tracking,
  web sign-up and login, profile validation and order re-checks, cart removal and checkout cancel, tests, evals and these docs.
- Claude also tested the code and reviewed it against the brief.

## Run

Needs Node.js 22.13 or newer.

```sh
export LLM_BASE_URL=https://api.groq.com/openai/v1   # any OpenAI-compatible API
export LLM_API_KEY=...
export LLM_MODEL=...                                 # a model that supports tool calling
npm start
```

Open `http://localhost:3000` and sign up. Without the three `LLM_*` variables, chat falls back to fixed keyword rules.
`DB_PATH` sets the database file (default `data/twiggy.db`).

## MCP

Get a test token:

```sh
curl -X POST http://localhost:3000/api/eval/token -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Endpoint: `/mcp` (Streamable HTTP) with `Authorization: Bearer TOKEN`.
Tools: search_restaurants, get_menu, add_to_cart, set_quantity, view_cart, preview_order, place_order, track_order, cancel_order, order_history.

## Tests and evals

```sh
npm test
npm run eval
```

The eval calls the chat endpoint over HTTP and places orders through MCP, on the first 25 sample intents.
Run it between 10:00 and 23:00 IST, when restaurants are open.

## Results

Keyword rules (no LLM): 25/25, 0 constraint violations. This says nothing about LLM quality.

LLM agent: not measured yet. Run `npm run eval` with the `LLM_*` variables and paste the output here.

## Limits

- On a host without a persistent disk, the database resets on redeploy or restart.
- Chat history is kept in memory.
- Dishes can be added only from the city saved in your profile, even when browsing by live location.
- Only failed logins are rate limited. UPI and card are demo choices; no payment is taken.
- An outside MCP client's model could confirm an order without asking its user.
