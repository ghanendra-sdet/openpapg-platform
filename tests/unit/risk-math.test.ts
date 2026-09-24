import { describe, it, expect } from 'vitest';
import { assessRisk } from '../../src/modules/risk/risk-math.js';

describe('assessRisk', () => {
  it('approves a normal, low-velocity, ordinary-amount payment', () => {
    const result = assessRisk({ velocityCountInWindow: 1, amountPaise: 50000n });
    expect(result.decision).toBe('APPROVE');
    expect(result.score).toBe(0);
  });

  it('a lone moderate-velocity signal (3-4 attempts) alone stays under the CHALLENGE threshold - one weak signal should not challenge a legitimate customer', () => {
    const result = assessRisk({ velocityCountInWindow: 3, amountPaise: 50000n });
    expect(result.score).toBe(25);
    expect(result.decision).toBe('APPROVE');
  });

  it('challenges once high velocity (5+ attempts) crosses the threshold on its own', () => {
    const result = assessRisk({ velocityCountInWindow: 5, amountPaise: 50000n });
    expect(result.score).toBe(40);
    expect(result.decision).toBe('CHALLENGE');
  });

  it('blocks on high velocity (5+ attempts) combined with a large amount', () => {
    const result = assessRisk({ velocityCountInWindow: 5, amountPaise: 20_000_000n });
    expect(result.decision).toBe('BLOCK');
    expect(result.score).toBe(70);
  });

  it('flags amounts over the illustrative ₹1,00,000 threshold on their own as CHALLENGE, not BLOCK', () => {
    const result = assessRisk({ velocityCountInWindow: 1, amountPaise: 20_000_000n });
    expect(result.score).toBe(30);
    expect(result.decision).toBe('CHALLENGE');
  });

  it('never exceeds a score of 100 even when every signal triggers', () => {
    const result = assessRisk({ velocityCountInWindow: 10, amountPaise: 50_000_000n });
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('always includes at least one reason, even when approving', () => {
    const result = assessRisk({ velocityCountInWindow: 1, amountPaise: 1000n });
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it('respects a forced decision for testing, bypassing the real scoring rules', () => {
    const blocked = assessRisk({ velocityCountInWindow: 1, amountPaise: 1000n, forcedDecision: 'BLOCK' });
    expect(blocked.decision).toBe('BLOCK');

    const challenged = assessRisk({ velocityCountInWindow: 1, amountPaise: 1000n, forcedDecision: 'CHALLENGE' });
    expect(challenged.decision).toBe('CHALLENGE');
  });
});
