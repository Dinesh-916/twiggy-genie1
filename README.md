# Twiggy Genie

Food ordering through a web app or any MCP client. Node.js with no npm dependencies, SQLite, plain HTML.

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
