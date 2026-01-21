const fs = require('fs');
const path = require('path');
const { describe, it, expect } = require('vitest');
const { parseWallet, parseLedgerMonth, parseListings } = require('../src/parsers');

const fixturesDir = path.join(__dirname, 'fixtures');

function readFixture(name) {
  return fs.readFileSync(path.join(fixturesDir, name), 'utf-8');
}

describe('parsers', () => {
  it('parses wallet snapshot', () => {
    const html = readFixture('wallet.html');
    const result = parseWallet(html);
    expect(result.currency).toBe('USD');
    expect(result.available_cash).toBe(120.5);
    expect(result.pending_cash).toBe(45);
    expect(result.added_funds_cash).toBe(20);
    expect(result.credit).toBe(5);
  });

  it('parses ledger month', () => {
    const html = readFixture('ledger.html');
    const result = parseLedgerMonth(html, '2024-04');
    expect(result.month).toBe('2024-04');
    expect(result.entries.length).toBe(2);
    expect(result.entries[0].entry_type).toBe('sales_proceeds');
  });

  it('parses listings with dedupe', () => {
    const html = readFixture('listings.html');
    const result = parseListings(html);
    expect(result.length).toBe(2);
    expect(result[0].listing_id).toBe('123e4567-e89b-12d3-a456-426614174000');
  });
});
