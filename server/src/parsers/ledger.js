const cheerio = require('cheerio');
const crypto = require('crypto');

function parseMoney(text) {
  if (!text) return null;
  const cleaned = text.replace(/[^0-9.-]/g, '');
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isNaN(value) ? null : value;
}

function normalizeEntryType(raw) {
  const lower = raw.toLowerCase();
  if (lower.includes('sale')) return 'sales_proceeds';
  if (lower.includes('withdraw')) return 'withdraw';
  if (lower.includes('credit received')) return 'credit_received';
  if (lower.includes('credit expired')) return 'credit_expired';
  return 'other';
}

function hashEntry(entry) {
  const source = [
    entry.date,
    entry.entry_type,
    entry.status,
    entry.amount,
    entry.fee,
    entry.wallet_change,
    entry.ending_balance,
    entry.title,
  ].join('|');
  return crypto.createHash('sha256').update(source).digest('hex');
}

function parseLedgerMonth(html, month) {
  const $ = cheerio.load(html);
  const monthNode = month ? $(`#${month}`) : $('*[id]')
    .filter((_, el) => /\d{4}-\d{2}/.test($(el).attr('id') || ''))
    .first();

  const resolvedMonth = monthNode.attr('id') || month;
  const summary = {
    listings_sold: null,
    listings_purchased: null,
    completed_sale_usd: null,
    completed_purchase_usd: null,
    withdraw_usd: null,
  };

  monthNode.find('li,div').each((_, el) => {
    const text = $(el).text().replace(/\s+/g, ' ').trim().toLowerCase();
    if (text.includes('listings sold')) summary.listings_sold = parseMoney(text);
    if (text.includes('listings purchased')) summary.listings_purchased = parseMoney(text);
    if (text.includes('completed sales')) summary.completed_sale_usd = parseMoney(text);
    if (text.includes('completed purchases')) summary.completed_purchase_usd = parseMoney(text);
    if (text.includes('withdraw')) summary.withdraw_usd = parseMoney(text);
  });

  const entries = [];
  monthNode.find('tr').each((_, row) => {
    const cells = $(row).find('td');
    if (!cells.length) return;
    const first = $(cells[0]).text().replace(/\s+/g, ' ').trim();
    const dateMatch = first.match(/(\d{4}-\d{2}-\d{2})\s*\|\s*(.*)/);
    const date = dateMatch ? dateMatch[1] : null;
    const title = dateMatch ? dateMatch[2].trim() : first;
    const availabilityText = $(row).text();
    const status = /available in/i.test(availabilityText) ? 'pending' : 'posted';
    const availability_in = status === 'pending'
      ? (availabilityText.match(/Available in\s*(.*)/i) || [])[1]?.trim() || null
      : null;
    const amount = parseMoney($(cells[1]).text());
    const fee = parseMoney($(cells[2]).text());
    const wallet_change = parseMoney($(cells[3]).text());
    const ending_balance = parseMoney($(cells[4]).text());
    const currencyMatch = $(cells[1]).text().match(/([A-Z]{3})/);
    const currency = currencyMatch ? currencyMatch[1] : null;
    const entry_type = normalizeEntryType(title || '');

    const entry = {
      month: resolvedMonth,
      date,
      entry_type,
      status,
      availability_in,
      amount,
      fee,
      wallet_change,
      ending_balance,
      currency,
      title,
      meta: { raw: first },
    };
    entry.id = hashEntry(entry);
    entries.push(entry);
  });

  return {
    month: resolvedMonth,
    summary,
    entries,
  };
}

module.exports = {
  parseLedgerMonth,
};
