# GF Monitory

Full-stack demo that ingests captured HTML (wallet, ledger, listings) and serves normalized APIs for a simple UI.

## Stack
- Backend: Node.js + Express
- Frontend: React + Vite (TypeScript)
- Persistence: SQLite (better-sqlite3)
- HTML parsing: Cheerio

## Setup
```bash
npm install
npm run dev
```

- Backend runs on `http://localhost:3001`
- Frontend runs on `http://localhost:5173`

## Environment
Copy `.env.example` if you want to override defaults.

```bash
cp .env.example .env
```

## Ingest HTML
Use the **Ingest** screen in the UI, or via curl:

### Wallet
```bash
curl -X POST http://localhost:3001/api/ingest/html \
  -H "Content-Type: application/json" \
  -d '{"kind":"wallet","html":"<div>USD Wallet...</div>","capturedAt":"2024-05-01T12:00:00Z"}'
```

### Ledger
```bash
curl -X POST http://localhost:3001/api/ingest/html \
  -H "Content-Type: application/json" \
  -d '{"kind":"ledger","month":"2024-04","html":"<section id=\"2024-04\">...</section>"}'
```

### Listings
```bash
curl -X POST http://localhost:3001/api/ingest/html \
  -H "Content-Type: application/json" \
  -d '{"kind":"listings","html":"<div class=\"item-id-...\">...</div>"}'
```

## API Endpoints
- `POST /api/ingest/html`
- `GET /api/wallet`
- `GET /api/wallet/ledger?month=YYYY-MM&limit=100&cursor=...`
- `GET /api/listings?tab=all|draft|on_sale|sold|expired&q=...&sort=created_desc|price_asc|price_desc&limit=50&cursor=...`
- `POST /api/reset` (dev only)

## UI
- **Wallet**: Available, Pending, Added Funds, Credit + breakdown
- **Ledger**: Select month, summary, entries
- **Listings**: Tabs, search, sort, load more
- **Ingest**: Paste HTML and submit

## Tests
```bash
npm run test
```
