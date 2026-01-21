import { useState } from 'react';
import WalletPage from './pages/WalletPage';
import LedgerPage from './pages/LedgerPage';
import ListingsPage from './pages/ListingsPage';
import IngestPage from './pages/IngestPage';

const tabs = ['Wallet', 'Ledger', 'Listings', 'Ingest'] as const;

export default function App() {
  const [active, setActive] = useState<(typeof tabs)[number]>('Wallet');

  return (
    <div className="app">
      <header>
        <h1>GF Monitory</h1>
        <nav>
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              className={active === tab ? 'active' : ''}
              onClick={() => setActive(tab)}
            >
              {tab}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {active === 'Wallet' && <WalletPage />}
        {active === 'Ledger' && <LedgerPage />}
        {active === 'Listings' && <ListingsPage />}
        {active === 'Ingest' && <IngestPage />}
      </main>
    </div>
  );
}
