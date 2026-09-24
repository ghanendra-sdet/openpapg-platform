import { describe, it, expect } from 'vitest';
import { formatLogLine } from '../../src/lib/logger.js';

describe('formatLogLine', () => {
  it('produces valid JSON with the core fields', () => {
    const line = formatLogLine('info', 'something happened');
    const parsed = JSON.parse(line);
    expect(parsed.level).toBe('info');
    expect(parsed.message).toBe('something happened');
    expect(parsed.timestamp).toBeTruthy();
  });

  it('includes extra fields, e.g. a correlation ID, alongside the core ones', () => {
    const line = formatLogLine('error', 'request failed', { correlationId: 'abc-123', status: 500 });
    const parsed = JSON.parse(line);
    expect(parsed.correlationId).toBe('abc-123');
    expect(parsed.status).toBe(500);
  });

  it('produces one line with no embedded newlines - required for line-based log aggregation', () => {
    const line = formatLogLine('info', 'multi\nline\nmessage');
    expect(line.split('\n').length).toBe(1);
  });
});
