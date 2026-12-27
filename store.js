// SQLite persistence. The server works on in-memory maps and writes them through here after each change.
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');

const tables = ['users', 'tokens', 'carts', 'confirmations', 'orders'];
const db = new DatabaseSync(process.env.DB_PATH || path.join(__dirname, 'data', 'twiggy.db'));
for (const t of tables) db.exec(`CREATE TABLE IF NOT EXISTS ${t}(key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
const written = new Map(); // what is already on disk, so only changed rows are written

function load(maps) {
  for (const t of tables) {
    for (const row of db.prepare(`SELECT key, value FROM ${t}`).all()) {
      maps[t].set(row.key, JSON.parse(row.value));
      written.set(`${t}:${row.key}`, row.value);
    }
  }
}

function save(maps) {
  for (const t of tables) {
    const put = db.prepare(`INSERT INTO ${t}(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`);
    for (const [key, data] of maps[t]) {
      const value = JSON.stringify(data);
      if (written.get(`${t}:${key}`) === value) continue;
      put.run(key, value);
      written.set(`${t}:${key}`, value);
    }
  }
}

module.exports = { load, save };
