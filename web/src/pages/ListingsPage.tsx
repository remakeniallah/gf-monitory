import { useEffect, useState } from 'react';
import { fetchListings, ListingItem } from '../api';

const tabs = ['all', 'draft', 'on_sale', 'sold', 'expired'] as const;

export default function ListingsPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('created_desc');
  const [items, setItems] = useState<ListingItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadListings = async (reset = false) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchListings({
        tab,
        q: q || undefined,
        sort,
        limit: 12,
        cursor: reset ? null : cursor,
      });
      setCursor(data.page.next_cursor);
      setItems((prev) => (reset ? data.items : [...prev, ...data.items]));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadListings(true);
  }, [tab, sort]);

  return (
    <section>
      <h2>Listings</h2>
      <div className="toolbar">
        <div className="tabs">
          {tabs.map((item) => (
            <button
              key={item}
              type="button"
              className={tab === item ? 'active' : ''}
              onClick={() => setTab(item)}
            >
              {item.replace('_', ' ')}
            </button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Search name or category"
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="created_desc">Newest</option>
          <option value="price_asc">Price asc</option>
          <option value="price_desc">Price desc</option>
        </select>
        <button type="button" onClick={() => loadListings(true)}>
          Search
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="listings">
        {items.map((item) => (
          <article className="card" key={item.listing_id}>
            <h3>{item.name || 'Untitled'}</h3>
            <p className="muted">{item.category}</p>
            <p>{item.price ?? '--'} {item.currency}</p>
            <p>Status: {item.status}</p>
            <p>Delivery: {item.delivery_type ?? 'n/a'}</p>
            <p className="muted">{item.created_or_sold_relative}</p>
            {item.primary_link && (
              <a href={item.primary_link} target="_blank" rel="noreferrer">
                View
              </a>
            )}
          </article>
        ))}
      </div>
      <button type="button" onClick={() => loadListings()} disabled={loading || !cursor}>
        {cursor ? 'Load more' : 'No more'}
      </button>
    </section>
  );
}
