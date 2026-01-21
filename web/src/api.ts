export type WalletResponse = {
  currency: string | null;
  available_cash: number | null;
  pending_cash: number | null;
  added_funds_cash: number | null;
  credit: number | null;
  breakdown: { label: string; amount: number | null }[];
  captured_at?: string;
};

export type LedgerEntry = {
  id: string;
  date: string | null;
  entry_type: string;
  status: string;
  availability_in: string | null;
  amount: number | null;
  fee: number | null;
  wallet_change: number | null;
  ending_balance: number | null;
  currency: string | null;
  title: string | null;
  meta: Record<string, unknown>;
};

export type LedgerResponse = {
  items: LedgerEntry[];
  summary: Record<string, number | null> | null;
  page: { limit: number; next_cursor: string | null };
};

export type ListingItem = {
  listing_id: string;
  status: string;
  sold_substatus: string | null;
  delivery_type: string | null;
  name: string;
  category: string | null;
  price: number | null;
  currency: string | null;
  created_or_sold_relative: string | null;
  primary_link: string | null;
  last_seen_at: string | null;
  meta: Record<string, unknown>;
};

export type ListingsResponse = {
  items: ListingItem[];
  page: { limit: number; next_cursor: string | null };
};

export async function fetchWallet(): Promise<WalletResponse> {
  const res = await fetch('/api/wallet');
  if (!res.ok) throw new Error('Failed to fetch wallet');
  return res.json();
}

export async function fetchLedger(params: {
  month?: string;
  limit?: number;
  cursor?: string | null;
}): Promise<LedgerResponse> {
  const query = new URLSearchParams();
  if (params.month) query.set('month', params.month);
  if (params.limit) query.set('limit', String(params.limit));
  if (params.cursor) query.set('cursor', params.cursor);
  const res = await fetch(`/api/wallet/ledger?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch ledger');
  return res.json();
}

export async function fetchListings(params: {
  tab: string;
  q?: string;
  sort?: string;
  limit?: number;
  cursor?: string | null;
}): Promise<ListingsResponse> {
  const query = new URLSearchParams();
  query.set('tab', params.tab);
  if (params.q) query.set('q', params.q);
  if (params.sort) query.set('sort', params.sort);
  if (params.limit) query.set('limit', String(params.limit));
  if (params.cursor) query.set('cursor', params.cursor);
  const res = await fetch(`/api/listings?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch listings');
  return res.json();
}

export async function ingestHtml(payload: {
  kind: 'wallet' | 'ledger' | 'listings';
  html: string;
  month?: string;
  capturedAt?: string;
}) {
  const res = await fetch('/api/ingest/html', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to ingest');
  return res.json();
}
