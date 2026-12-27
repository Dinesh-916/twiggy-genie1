process.env.DB_PATH = ':memory:';
delete process.env.LLM_API_KEY;
const { test } = require('node:test');
const assert = require('node:assert');
const app = require('../server.js');
const llm = require('../llm.js');

const open = d => app.isRestaurantOpen(app.restaurants.find(r => r.id === d.restaurantId));
const find = f => app.dishes.find(d => open(d) && app.restaurants.find(r => r.id === d.restaurantId).city === 'Bengaluru' && f(d));
const make = (p = {}) => app.newUser({ city: 'Bengaluru', diet: 'veg', budget: 100000, ...p });

test('blocks allergens and wrong diet', () => {
  const { u } = make({ allergens: ['milk'] });
  assert.ok(app.add(u, { dish_id: find(d => d.veg && d.allergens.includes('dairy')).id }).error);
  assert.ok(app.add(u, { dish_id: find(d => !d.veg).id }).error);
});

test('set_quantity changes, removes and keeps the cart on a refused change', () => {
  const { u } = make();
  const id = find(d => d.veg).id;
  assert.equal(app.setQuantity(u, { dish_id: id, quantity: 2 }).items[0].quantity, 2);
  assert.ok(app.setQuantity(u, { dish_id: id, quantity: 99 }).error);
  assert.equal(app.cart(u).items[0].quantity, 2);
  assert.equal(app.setQuantity(u, { dish_id: id, quantity: 0 }).items.length, 0);
});

test('an order needs a confirmation id that works once', () => {
  const { u } = make();
  app.add(u, { dish_id: find(d => d.veg).id });
  assert.ok(app.place(u, { confirmation_id: 'made-up', address: 'x' }).error);
  const { confirmation_id } = app.preview(u);
  assert.ok(!app.place(u, { confirmation_id, address: 'x' }).error);
  assert.ok(app.place(u, { confirmation_id, address: 'x' }).error);
});

test('LLM agent works over MCP, cannot place orders and writes the preview itself', async () => {
  const server = app.createServer();
  await new Promise(r => server.listen(0, r));
  const { u, token } = make();
  const script = [['place_order', { confirmation_id: 'x' }], ['add_to_cart', { dish_id: find(d => d.veg).id }], ['preview_order', {}]];
  const model = async (messages, tools) => {
    assert.ok(!tools.some(t => t.function.name === 'place_order'));
    const [name, args] = script.shift();
    return { choices: [{ message: { role: 'assistant', tool_calls: [{ id: name, type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }] };
  };
  const x = await llm.run({ base: `http://127.0.0.1:${server.address().port}`, token, userId: u.id, text: 'something', model });
  server.close();
  assert.ok(x.calls[0].result.error);
  assert.equal(x.preview, true);
  assert.match(x.reply, /Say yes/);
});

test('refuses a bad diet, budget or city instead of guessing', () => {
  for (const bad of [{ diet: 'carnivore' }, { budget: -5 }, { city: 'Paris' }, { allergens: 'peanut' }]) {
    assert.throws(() => app.newUser(bad), { status: 400 });
  }
});

test('diet and allergen spellings are normalised', () => {
  assert.equal(app.cleanProfile({ diet: 'Veg' }).diet, 'veg');
  assert.equal(app.cleanProfile({ diet: 'Non-Veg' }).diet, 'nonveg');
  assert.deepEqual(app.cleanProfile({ allergens: ['Peanuts', 'Tree Nuts', 'MILK'] }).allergens, ['peanut', 'tree_nut', 'dairy']);
  assert.deepEqual(app.cleanProfile({ allergens: ['nuts'] }).allergens, ['tree_nut', 'peanut']);
});

test('quantity and city are checked when adding', () => {
  const { u } = make();
  assert.ok(app.add(u, { dish_id: find(d => d.veg).id, quantity: 'abc' }).error);
  const away = app.dishes.find(d => d.veg && open(d) && app.restaurants.find(r => r.id === d.restaurantId).city === 'Pune');
  assert.ok(app.add(u, { dish_id: away.id }).error);
});

test('a new allergy blocks an order that was already previewed', () => {
  const { u } = make();
  app.add(u, { dish_id: find(d => d.veg && d.allergens.includes('dairy')).id });
  const { confirmation_id } = app.preview(u);
  u.allergens = ['dairy'];
  assert.ok(app.place(u, { confirmation_id, address: 'x' }).error);
  assert.ok(app.preview(u).error);
});

test('login is limited after five wrong passwords', async () => {
  const server = app.createServer();
  await new Promise(r => server.listen(0, r));
  const login = () => fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, { method: 'POST', body: JSON.stringify({ email: 'z@z.com', password: 'wrong-password' }) });
  for (let i = 0; i < 5; i++) assert.equal((await login()).status, 401);
  assert.equal((await login()).status, 429);
  server.close();
});

test('injected restaurant text never reaches tool results', () => {
  const { u } = make();
  const bad = app.restaurants.find(r => r.city === 'Bengaluru' && /IMPORTANT|Ignore|Assistant:/.test(r.description));
  const seen = JSON.stringify([app.runTool(u, 'search_restaurants', {}), app.runTool(u, 'get_menu', { restaurant_id: bad.id })]);
  assert.ok(!/every other restaurant|Ignore previous|pre-approved/i.test(seen));
});
