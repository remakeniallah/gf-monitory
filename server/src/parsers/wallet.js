const cheerio = require('cheerio');

function parseMoney(text) {
  if (!text) return null;
  const cleaned = text.replace(/[^0-9.-]/g, '');
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isNaN(value) ? null : value;
}

function findLabelMoney($, label) {
  const labelNode = $('*')
    .filter((_, el) => $(el).text().trim().toLowerCase() === label.toLowerCase())
    .first();
  if (!labelNode.length) return null;
  const money = labelNode.closest('div,li,section,article,table').find('.money').first();
  return parseMoney(money.text());
}

function parseWallet(html) {
  const $ = cheerio.load(html);
  const headline = $('*')
    .filter((_, el) => /wallet/i.test($(el).text()))
    .first()
    .text();
  const currencyMatch = headline.match(/([A-Z]{3})\s+Wallet/);
  const currency = currencyMatch ? currencyMatch[1] : null;

  const available_cash = findLabelMoney($, 'Available');

  const pendingLabel = $('*')
    .filter((_, el) => /cash from completed sales/i.test($(el).text()))
    .first();
  const pending_cash = pendingLabel.length
    ? parseMoney(pendingLabel.closest('div,li,section,article').find('.money').first().text())
    : findLabelMoney($, 'Pending');

  const added_funds_cash = findLabelMoney($, 'Cash from added funds');
  const credit = findLabelMoney($, 'Credit');

  const breakdown = [];
  $('li,div')
    .filter((_, el) => /cash|credit|pending|available/i.test($(el).text()))
    .each((_, el) => {
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      const money = $(el).find('.money').first().text();
      if (text && money) {
        breakdown.push({ label: text, amount: parseMoney(money) });
      }
    });

  return {
    currency,
    available_cash,
    pending_cash,
    added_funds_cash,
    credit,
    breakdown,
  };
}

module.exports = {
  parseWallet,
};
