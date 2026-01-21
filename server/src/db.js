const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'app.db');

function ensureDirectory() {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function initDb() {
  ensureDirectory();
  const db = new Database(dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS wallet_snapshot (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      currency TEXT,
      available_cash REAL,
      pending_cash REAL,
      added_funds_cash REAL,
      credit REAL,
      breakdown_json TEXT,
      captured_at TEXT
    );

    CREATE TABLE IF NOT EXISTS ledger_month (
      month TEXT PRIMARY KEY,
      summary_json TEXT,
      captured_at TEXT
    );

    CREATE TABLE IF NOT EXISTS ledger_entry (
      id TEXT PRIMARY KEY,
      month TEXT,
      date TEXT,
      entry_type TEXT,
      status TEXT,
      availability_in TEXT,
      amount REAL,
      fee REAL,
      wallet_change REAL,
      ending_balance REAL,
      currency TEXT,
      title TEXT,
      meta_json TEXT
    );

    CREATE TABLE IF NOT EXISTS listing (
      listing_id TEXT PRIMARY KEY,
      status TEXT,
      sold_substatus TEXT,
      delivery_type TEXT,
      name TEXT,
      category TEXT,
      price REAL,
      currency TEXT,
      created_or_sold_relative TEXT,
      primary_link TEXT,
      last_seen_at TEXT,
      meta_json TEXT
    );
  `);

  return db;
}

module.exports = {
  initDb,
  dbPath,
};
