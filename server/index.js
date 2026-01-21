const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { z } = require('zod');
const { initDb } = require('./src/db');
const { parseWallet, parseLedgerMonth, parseListings } = require('./src/parsers');

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;
const db = initDb();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

function encodeCursor(value) {
  if (!value) return null;
  return Buffer.from(JSON.stringify(value)).toString('base64');
}

function decodeCursor(cursor) {
  if (!cursor) return null;
  try {
    return JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'));
  } catch (error) {
    return null;
  }
}

const ingestSchema = z.object({
  kind: z.enum(['wallet', 'ledger', 'listings']),
  html: z.string().min(1),
  month: z.string().regex(/\d{4}-\d{2}/).optional(),
  capturedAt: z.string().datetime().optional(),
});

app.post('/api/ingest/html', (req, res) => {
  const result = ingestSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ ok: false, errors: result.error.flatten() });
  }

  const { kind, html, month, capturedAt } = result.data;
  const captured_at = capturedAt || new Date().toISOString();

  if (kind === 'wallet') {
    const parsed = parseWallet(html);
    const stmt = db.prepare(`
      INSERT INTO wallet_snapshot
        (currency, available_cash, pending_cash, added_funds_cash, credit, breakdown_json, captured_at)
      VALUES (@currency, @available_cash, @pending_cash, @added_funds_cash, @credit, @breakdown_json, @captured_at)
    `);
    stmt.run({
      currency: parsed.currency,
      available_cash: parsed.available_cash,
      pending_cash: parsed.pending_cash,
      added_funds_cash: parsed.added_funds_cash,
      credit: parsed.credit,
      breakdown_json: JSON.stringify(parsed.breakdown || []),
      captured_at,
    });
    return res.json({ ok: true, kind, stored: parsed });
  }

  if (kind === 'ledger') {
    const parsed = parseLedgerMonth(html, month);
    if (!parsed.month) {
      return res.status(400).json({ ok: false, error: 'Month not found in HTML or request.' });
    }

    const upsertMonth = db.prepare(`
      INSERT INTO ledger_month (month, summary_json, captured_at)
      VALUES (@month, @summary_json, @captured_at)
      ON CONFLICT(month) DO UPDATE SET
        summary_json = excluded.summary_json,
        captured_at = excluded.captured_at
    `);
    const deleteEntries = db.prepare('DELETE FROM ledger_entry WHERE month = ?');
    const insertEntry = db.prepare(`
      INSERT INTO ledger_entry
        (id, month, date, entry_type, status, availability_in, amount, fee, wallet_change, ending_balance, currency, title, meta_json)
      VALUES
        (@id, @month, @date, @entry_type, @status, @availability_in, @amount, @fee, @wallet_change, @ending_balance, @currency, @title, @meta_json)
    `);

    const transaction = db.transaction(() => {
      upsertMonth.run({
        month: parsed.month,
        summary_json: JSON.stringify(parsed.summary || {}),
        captured_at,
      });
      deleteEntries.run(parsed.month);
      parsed.entries.forEach((entry) => {
        insertEntry.run({
          ...entry,
          meta_json: JSON.stringify(entry.meta || {}),
        });
      });
    });

    transaction();
    return res.json({ ok: true, kind, stored: { month: parsed.month, count: parsed.entries.length } });
  }

  if (kind === 'listings') {
    const parsed = parseListings(html);
    const stmt = db.prepare(`
      INSERT INTO listing
        (listing_id, status, sold_substatus, delivery_type, name, category, price, currency, created_or_sold_relative, primary_link, last_seen_at, meta_json)
      VALUES
        (@listing_id, @status, @sold_substatus, @delivery_type, @name, @category, @price, @currency, @created_or_sold_relative, @primary_link, @last_seen_at, @meta_json)
      ON CONFLICT(listing_id) DO UPDATE SET
        status = excluded.status,
        sold_substatus = excluded.sold_substatus,
        delivery_type = excluded.delivery_type,
        name = excluded.name,
        category = excluded.category,
        price = excluded.price,
        currency = excluded.currency,
        created_or_sold_relative = excluded.created_or_sold_relative,
        primary_link = excluded.primary_link,
        last_seen_at = excluded.last_seen_at,
        meta_json = excluded.meta_json
    `);

    const transaction = db.transaction(() => {
      parsed.forEach((item) => {
        stmt.run({
          ...item,
          last_seen_at: captured_at,
          meta_json: JSON.stringify(item.meta || {}),
        });
      });
    });

    transaction();
    return res.json({ ok: true, kind, stored: { count: parsed.length } });
  }

  return res.status(400).json({ ok: false, error: 'Unknown kind' });
});

app.get('/api/wallet', (_req, res) => {
  const snapshot = db
    .prepare('SELECT * FROM wallet_snapshot ORDER BY captured_at DESC LIMIT 1')
    .get();
  if (!snapshot) {
    return res.json({ currency: null, available_cash: null, pending_cash: null, added_funds_cash: null, credit: null, breakdown: [] });
  }
  res.json({
    currency: snapshot.currency,
    available_cash: snapshot.available_cash,
    pending_cash: snapshot.pending_cash,
    added_funds_cash: snapshot.added_funds_cash,
    credit: snapshot.credit,
    breakdown: JSON.parse(snapshot.breakdown_json || '[]'),
    captured_at: snapshot.captured_at,
  });
});

app.get('/api/wallet/ledger', (req, res) => {
  const querySchema = z.object({
    month: z.string().regex(/\d{4}-\d{2}/).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100),
    cursor: z.string().optional(),
  });
  const queryResult = querySchema.safeParse(req.query);
  if (!queryResult.success) {
    return res.status(400).json({ ok: false, errors: queryResult.error.flatten() });
  }

  const { month, limit, cursor } = queryResult.data;
  const cursorValue = decodeCursor(cursor);
  const filters = [];
  const params = { limit };

  if (month) {
    filters.push('month = @month');
    params.month = month;
  }

  if (cursorValue?.date && cursorValue?.id) {
    filters.push('(date < @cursorDate OR (date = @cursorDate AND id < @cursorId))');
    params.cursorDate = cursorValue.date;
    params.cursorId = cursorValue.id;
  }

  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const items = db.prepare(`
    SELECT * FROM ledger_entry
    ${whereClause}
    ORDER BY date DESC, id DESC
    LIMIT @limit
  `).all(params);

  const summary = month
    ? db.prepare('SELECT summary_json FROM ledger_month WHERE month = ?').get(month)
    : null;

  const nextCursor = items.length
    ? encodeCursor({ date: items[items.length - 1].date, id: items[items.length - 1].id })
    : null;

  res.json({
    items: items.map((item) => ({
      ...item,
      meta: JSON.parse(item.meta_json || '{}'),
    })),
    summary: summary ? JSON.parse(summary.summary_json || '{}') : null,
    page: { limit, next_cursor: nextCursor },
  });
});

app.get('/api/listings', (req, res) => {
  const querySchema = z.object({
    tab: z.enum(['all', 'draft', 'on_sale', 'sold', 'expired']).default('all'),
    q: z.string().optional(),
    sort: z.enum(['created_desc', 'price_asc', 'price_desc']).default('created_desc'),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    cursor: z.string().optional(),
  });
  const queryResult = querySchema.safeParse(req.query);
  if (!queryResult.success) {
    return res.status(400).json({ ok: false, errors: queryResult.error.flatten() });
  }

  const { tab, q, sort, limit, cursor } = queryResult.data;
  const cursorValue = decodeCursor(cursor);
  const filters = [];
  const params = { limit };

  if (tab !== 'all') {
    filters.push('status = @status');
    params.status = tab;
  }

  if (q) {
    filters.push('(name LIKE @query OR category LIKE @query)');
    params.query = `%${q}%`;
  }

  let orderBy = 'last_seen_at DESC, listing_id DESC';
  if (sort === 'price_asc') {
    orderBy = 'price IS NULL ASC, price ASC, listing_id ASC';
  }
  if (sort === 'price_desc') {
    orderBy = 'price IS NULL ASC, price DESC, listing_id DESC';
  }

  if (cursorValue) {
    if (sort === 'created_desc' && cursorValue.last_seen_at && cursorValue.listing_id) {
      filters.push('(last_seen_at < @cursorSeen OR (last_seen_at = @cursorSeen AND listing_id < @cursorId))');
      params.cursorSeen = cursorValue.last_seen_at;
      params.cursorId = cursorValue.listing_id;
    }
    if (sort.startsWith('price') && cursorValue.price != null && cursorValue.listing_id) {
      const comparator = sort === 'price_asc' ? '>' : '<';
      filters.push(`(price ${comparator} @cursorPrice OR (price = @cursorPrice AND listing_id ${comparator} @cursorId))`);
      params.cursorPrice = cursorValue.price;
      params.cursorId = cursorValue.listing_id;
    }
  }

  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const items = db.prepare(`
    SELECT * FROM listing
    ${whereClause}
    ORDER BY ${orderBy}
    LIMIT @limit
  `).all(params);

  const nextCursor = items.length
    ? (sort === 'created_desc'
      ? encodeCursor({
        last_seen_at: items[items.length - 1].last_seen_at,
        listing_id: items[items.length - 1].listing_id,
      })
      : encodeCursor({
        price: items[items.length - 1].price,
        listing_id: items[items.length - 1].listing_id,
      }))
    : null;

  res.json({
    items: items.map((item) => ({
      ...item,
      meta: JSON.parse(item.meta_json || '{}'),
    })),
    page: { limit, next_cursor: nextCursor },
  });
});

app.post('/api/reset', (_req, res) => {
  db.exec('DELETE FROM wallet_snapshot; DELETE FROM ledger_month; DELETE FROM ledger_entry; DELETE FROM listing;');
  res.json({ ok: true });
});

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
