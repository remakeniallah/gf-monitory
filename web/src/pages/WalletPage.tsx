import { useEffect, useState } from 'react';
import { fetchWallet, WalletResponse } from '../api';

export default function WalletPage() {
  const [data, setData] = useState<WalletResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWallet()
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading...</p>;

  return (
    <section>
      <h2>Wallet / Balance</h2>
      <div className="grid">
        <div className="card">
          <h3>Available</h3>
          <p>{data.available_cash ?? '--'} {data.currency}</p>
        </div>
        <div className="card">
          <h3>Pending</h3>
          <p>{data.pending_cash ?? '--'} {data.currency}</p>
        </div>
        <div className="card">
          <h3>Added Funds</h3>
          <p>{data.added_funds_cash ?? '--'} {data.currency}</p>
        </div>
        <div className="card">
          <h3>Credit</h3>
          <p>{data.credit ?? '--'} {data.currency}</p>
        </div>
      </div>
      <div className="card">
        <h3>Breakdown</h3>
        <ul>
          {data.breakdown.map((item, idx) => (
            <li key={`${item.label}-${idx}`}>
              {item.label}: {item.amount ?? '--'} {data.currency}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
