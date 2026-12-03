const { Pool } = require('pg');
const url = process.env.DATABASE_URL;
const pool = new Pool({
  connectionString: url,
  ssl: url && !url.includes('localhost') ? { rejectUnauthorized: false } : false,
});

pool.on('error', (e) => console.error('DB pool error:', e.message));

exports.init = async () => {
  await pool.query(`CREATE TABLE IF NOT EXISTS subscribers (
    chat_id BIGINT PRIMARY KEY, created_at TIMESTAMPTZ DEFAULT now())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS levels (
    symbol TEXT PRIMARY KEY, level TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT now())`);
};
exports.list = async () =>
  (await pool.query('SELECT chat_id FROM subscribers')).rows.map((r) => Number(r.chat_id));
exports.add = (id) =>
  pool.query('INSERT INTO subscribers(chat_id) VALUES($1) ON CONFLICT DO NOTHING', [id]);
exports.remove = (id) => pool.query('DELETE FROM subscribers WHERE chat_id=$1', [id]);
exports.getLevel = async (sym) =>
  (await pool.query('SELECT level FROM levels WHERE symbol=$1', [sym])).rows[0]?.level;
exports.setLevel = (sym, level) =>
  pool.query(`INSERT INTO levels(symbol, level) VALUES($1,$2)
    ON CONFLICT (symbol) DO UPDATE SET level=$2, updated_at=now()`, [sym, level]);