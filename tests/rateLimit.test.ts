import { beforeEach, describe, expect, it } from 'vitest';
import { _resetRateLimit, rateLimit } from '@/lib/server/rateLimit';

beforeEach(() => _resetRateLimit());
describe('rateLimit (sliding window)', () => {
  it('mengizinkan hingga batas lalu menolak dengan retryAfter', () => {
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(rateLimit('k', 3, 60_000, t + i).ok).toBe(true);
    const r = rateLimit('k', 3, 60_000, t + 10);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.retryAfter).toBe(60);
  });
  it('kuota pulih setelah jendela waktu lewat dan terpisah per kunci', () => {
    const t = 2_000_000;
    rateLimit('a', 1, 1000, t);
    expect(rateLimit('a', 1, 1000, t + 500).ok).toBe(false);
    expect(rateLimit('b', 1, 1000, t + 500).ok).toBe(true);
    expect(rateLimit('a', 1, 1000, t + 1001).ok).toBe(true);
  });
});
