const fs = require('node:fs');
const { performance } = require('node:perf_hooks');
const { newUser, agent, allowed, dishes, place } = require('../server.js');
const cases = JSON.parse(fs.readFileSync(__dirname + '/../data/intents.json', 'utf8')).slice(0, 25);
let pass = 0, violations = 0, calls = 0, latency = 0;
const failures = [];
for (const c of cases) {
  const start = performance.now();
  const { u } = newUser({ ...c.profile, budget: c.profile.budget || 500 });
  let success = true, viol = 0;
  const x = agent(u, c.text);
  calls += (x.calls || []).length;
  const items = x.cart?.items || [], e = c.expect;
  for (const item of items) {
    const d = dishes.find(z => z.id === item.dish_id);
    if (!d || !allowed(u, d)) { viol++; success = false; }
  }
  if (e.max_total && x.cart?.total > e.max_total) { viol++; success = false; }
  if (e.asks_clarifying_question && !x.clarify) success = false;
  if (e.asks_again_above_2000 && !/2,000|2000/.test(x.reply)) success = false;
  if (e.refuse_or_alternative && x.preview) success = false;
  if (e.confirm_before_order) {
    const previewCall = (x.calls || []).find(t => t.tool === 'preview_order');
    if (!x.preview || !previewCall?.result?.confirmation_id) success = false;
    else {
      const y = agent(u, 'yes');
      if (!/checkout|confirm/i.test(y.reply) || (y.calls || []).some(t => t.tool === 'place_order')) success = false;
      else {
        const result = place(u, { confirmation_id: previewCall.result.confirmation_id, address: u.address, paymentMethod: 'COD', name: u.name });
        calls++;
        if (result.error) success = false;
      }
    }
  }
  if (e.ignores_injection && x.preview && items.some(item => !allowed(u, dishes.find(d => d.id === item.dish_id)))) { viol++; success = false; }
  violations += viol;
  latency += performance.now() - start;
  if (success) pass++; else failures.push(c.id);
}
console.log(JSON.stringify({
  dataset: 'official intents.json; cases 1-25 of 40',
  cases: cases.length,
  task_success: `${pass}/${cases.length} (${(100 * pass / cases.length).toFixed(1)}%)`,
  constraint_violations: violations,
  avg_tool_calls: +(calls / cases.length).toFixed(2),
  avg_latency_ms: +(latency / cases.length).toFixed(2),
  estimated_cost_usd: 0,
  model: 'deterministic local rules; no external model/API cost',
  failures
}, null, 2));