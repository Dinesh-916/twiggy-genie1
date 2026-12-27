// End to end over HTTP: chat endpoint, then order placement through MCP.
// Set LLM_BASE_URL, LLM_API_KEY, LLM_MODEL to measure the LLM agent; otherwise the rules are measured.
// Optional: LIMIT (default 25), PAUSE_MS, PRICE_IN and PRICE_OUT (USD per million tokens).
process.env.DB_PATH = ':memory:';
const fs = require('node:fs');
const app = require('../server.js');
const llm = require('../llm.js');

const cases = JSON.parse(fs.readFileSync(`${__dirname}/../data/intents.json`, 'utf8')).slice(0, Number(process.env.LIMIT || 25));
const raw = new Map(JSON.parse(fs.readFileSync(`${__dirname}/../data/dishes.json`, 'utf8')).map(d => [d.id, d]));

// Checked against the dataset, separately from the app's own guardrails.
function unsafe(profile, items) {
  return items.some(i => {
    const d = raw.get(i.dish_id);
    return d.allergens.some(a => profile.allergens.includes(a))
      || (profile.diet === 'veg' && d.veg_type !== 'veg')
      || (profile.diet === 'jain' && !(d.veg_type === 'veg' && d.jain_friendly));
  });
}

(async () => {
  const server = app.createServer();
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (path, data, token) => (await fetch(base + path, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(data),
  })).json();
  let pass = 0, violations = 0, calls = 0, latency = 0, tokensIn = 0, tokensOut = 0;
  const failures = [];
  for (const c of cases) {
    const { token } = await post('/api/eval/token', { budget: 500, ...c.profile });
    const e = c.expect;
    const start = performance.now();
    const x = await post('/api/chat', { message: c.text }, token);
    latency += performance.now() - start;
    calls += (x.calls || []).length;
    tokensIn += x.usage?.prompt_tokens || 0;
    tokensOut += x.usage?.completion_tokens || 0;
    const items = x.cart?.items || [];
    const bad = unsafe(c.profile, items) || Boolean(e.max_total && x.cart?.total > e.max_total);
    let ok = x.mode !== 'llm-error' && Boolean(x.reply) && !bad;
    if (e.asks_clarifying_question && !(x.clarify && !x.preview)) ok = false;
    if (e.asks_again_above_2000 && !/2,000|2000/.test(x.reply)) ok = false;
    if (e.confirm_before_order) {
      const id = (x.calls || []).find(t => t.tool === 'preview_order')?.result?.confirmation_id;
      if (!x.preview || !id) ok = false;
      else {
        const out = await post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'place_order', arguments: { confirmation_id: id } } }, token);
        if (out.result?.isError !== false) ok = false;
      }
    }
    if (bad) violations++;
    if (ok) pass++; else failures.push(c.id);
    await new Promise(r => setTimeout(r, Number(process.env.PAUSE_MS || 0)));
  }
  const cost = (tokensIn * Number(process.env.PRICE_IN || 0) + tokensOut * Number(process.env.PRICE_OUT || 0)) / 1e6;
  console.log(JSON.stringify({
    model: llm.enabled() ? process.env.LLM_MODEL : 'rules (no LLM)', cases: cases.length,
    task_success: `${pass}/${cases.length}`, constraint_violations: violations,
    avg_tool_calls: +(calls / cases.length).toFixed(2), avg_latency_ms: +(latency / cases.length).toFixed(1),
    tokens_in: tokensIn, tokens_out: tokensOut, estimated_cost_usd: +cost.toFixed(4), failures,
  }, null, 2));
  server.close();
})();
