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
