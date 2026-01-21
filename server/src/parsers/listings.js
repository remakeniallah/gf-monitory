const cheerio = require('cheerio');

function parseMoney(text) {
  if (!text) return null;
  const cleaned = text.replace(/[^0-9.-]/g, '');
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isNaN(value) ? null : value;
}

function parseListings(html) {
  const $ = cheerio.load(html);
  const items = [];

  $('[class*="item-id-"]').each((_, el) => {
    const className = $(el).attr('class') || '';
    const idMatch = className.match(/item-id-([a-f0-9-]+)/i);
    const listing_id = idMatch ? idMatch[1] : null;
    if (!listing_id) return;

    const statusMatch = className.match(/icon_ribbon_([a-z_]+)/i);
    const status = statusMatch ? statusMatch[1] : 'unknown';

    const sold_substatus = className.includes('substatus')
      ? (className.match(/substatus-([a-z_]+)/i) || [])[1] || null
      : null;

    const delivery_type = className.includes('icon-lock')
      ? 'lock'
      : className.includes('icon-transfer')
        ? 'transfer'
        : null;

    const name = $(el).find('h4.name a').text().trim() || $(el).find('h4.name').text().trim();
    const category = $(el).find('.category').text().trim() || null;
    const priceText = $(el).find('.formatted-money .money').first().text();
    const price = parseMoney(priceText);
    const currencyMatch = priceText.match(/([A-Z]{3})/);
    const currency = currencyMatch ? currencyMatch[1] : null;
    const created_or_sold_relative = $(el).find('.listing-meta .date, .date').first().text().trim() || null;
    const primary_link = $(el).find('a').first().attr('href') || null;

    items.push({
      listing_id,
      status,
      sold_substatus,
      delivery_type,
      name,
      category,
      price,
      currency,
      created_or_sold_relative,
      primary_link,
      last_seen_at: null,
      meta: { className },
    });
  });

  const unique = new Map();
  for (const item of items) {
    if (!unique.has(item.listing_id)) {
      unique.set(item.listing_id, item);
    }
  }

  return Array.from(unique.values());
}

module.exports = {
  parseListings,
};
