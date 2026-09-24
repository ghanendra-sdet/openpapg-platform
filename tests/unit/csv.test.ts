import { describe, it, expect } from 'vitest';
import { toCsv } from '../../src/modules/reports/csv.js';

describe('toCsv', () => {
  it('produces a header row plus one row per record', () => {
    const csv = toCsv([{ id: 'p1', amount: 1000 }], ['id', 'amount']);
    expect(csv).toBe('id,amount\np1,1000\n');
  });

  it('quotes fields containing a comma', () => {
    const csv = toCsv([{ note: 'Hello, world' }], ['note']);
    expect(csv).toBe('note\n"Hello, world"\n');
  });

  it('escapes embedded double quotes by doubling them', () => {
    const csv = toCsv([{ note: 'She said "hi"' }], ['note']);
    expect(csv).toBe('note\n"She said ""hi"""\n');
  });

  it('quotes fields containing a newline', () => {
    const csv = toCsv([{ note: 'line1\nline2' }], ['note']);
    expect(csv).toBe('note\n"line1\nline2"\n');
  });

  it('renders a missing field as an empty string, not "undefined"', () => {
    const csv = toCsv([{ id: 'p1' }], ['id', 'missing']);
    expect(csv).toBe('id,missing\np1,\n');
  });

  it('produces just the header for an empty row set', () => {
    const csv = toCsv([], ['id', 'amount']);
    expect(csv).toBe('id,amount\n');
  });
});
