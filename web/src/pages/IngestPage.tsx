import { useState } from 'react';
import { ingestHtml } from '../api';

export default function IngestPage() {
  const [kind, setKind] = useState<'wallet' | 'ledger' | 'listings'>('wallet');
  const [month, setMonth] = useState('');
  const [html, setHtml] = useState('');
  const [response, setResponse] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError(null);
    setResponse('');
    try {
      const data = await ingestHtml({
        kind,
        html,
        month: kind === 'ledger' && month ? month : undefined,
      });
      setResponse(JSON.stringify(data, null, 2));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section>
      <h2>Ingest HTML</h2>
      <div className="toolbar">
        <label>
          Kind
          <select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
            <option value="wallet">Wallet</option>
            <option value="ledger">Ledger</option>
            <option value="listings">Listings</option>
          </select>
        </label>
        {kind === 'ledger' && (
          <label>
            Month
            <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
          </label>
        )}
      </div>
      <textarea
        placeholder="Paste captured HTML here"
        value={html}
        onChange={(event) => setHtml(event.target.value)}
      />
      <button type="button" onClick={submit} disabled={loading || !html.trim()}>
        {loading ? 'Ingesting...' : 'Submit'}
      </button>
      {error && <p className="error">{error}</p>}
      {response && (
        <pre className="code">{response}</pre>
      )}
    </section>
  );
}
