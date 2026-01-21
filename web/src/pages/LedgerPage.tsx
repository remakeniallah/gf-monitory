import { useEffect, useState } from 'react';
import { fetchLedger, LedgerEntry, LedgerResponse } from '../api';

function formatMoney(value: number | null, currency: string | null) {
  if (value == null) return '--';
  return `${value} ${currency ?? ''}`;
}

export default function LedgerPage() {
  const [month, setMonth] = useState<string>('');
  const [items, setItems] = useState<LedgerEntry[]>([]);
  const [summary, setSummary] = useState<LedgerResponse['summary']>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLedger = async (reset = false) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLedger({
        month: month || undefined,
        limit: 20,
        cursor: reset ? null : cursor,
      });
      setSummary(data.summary);
      setCursor(data.page.next_cursor);
      setItems((prev) => (reset ? data.items : [...prev, ...data.items]));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLedger(true);
  }, [month]);

  return (
    <section>
      <h2>Wallet Ledger</h2>
      <div className="toolbar">
        <label>
          Month
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
        </label>
        <button type="button" onClick={() => loadLedger(true)} disabled={loading}>
          Refresh
        </button>
      </div>
      {summary && (
        <div className="grid">
          {Object.entries(summary).map(([key, value]) => (
            <div className="card" key={key}>
              <h4>{key.replace(/_/g, ' ')}</h4>
              <p>{value ?? '--'}</p>
            </div>
          ))}
        </div>
      )}
      {error && <p className="error">{error}</p>}
      <div className="table">
        <div className="table-row header">
          <span>Date</span>
          <span>Type</span>
          <span>Status</span>
          <span>Amount</span>
          <span>Fee</span>
          <span>Change</span>
          <span>Ending</span>
        </div>
        {items.map((entry) => (
          <div className="table-row" key={entry.id}>
            <span>{entry.date ?? '--'}</span>
            <span>{entry.title ?? entry.entry_type}</span>
            <span>
              <span className={`badge ${entry.status}`}>{entry.status}</span>
              {entry.availability_in ? ` (${entry.availability_in})` : ''}
            </span>
            <span>{formatMoney(entry.amount, entry.currency)}</span>
            <span>{formatMoney(entry.fee, entry.currency)}</span>
            <span>{formatMoney(entry.wallet_change, entry.currency)}</span>
            <span>{formatMoney(entry.ending_balance, entry.currency)}</span>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => loadLedger()} disabled={loading || !cursor}>
        {cursor ? 'Load more' : 'No more'}
      </button>
    </section>
  );
}
