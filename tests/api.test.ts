import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ServerAi from '@/lib/server-ai';
import type * as SupabaseServer from '@/lib/server/supabaseServer';

// Route dimuat ulang per uji agar env (mode demo/live, kunci Gemini) terbaca segar.
async function load<T>(path: string): Promise<T> { vi.resetModules(); return (await import(path)) as T; }
type Handler = { POST: (req: Request) => Promise<Response> };
const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.' + Math.floor(Math.random() * 250), ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

beforeEach(() => {
  vi.stubEnv('GEMINI_API_KEY', '');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
});
afterEach(() => { vi.unstubAllEnvs(); });

describe('/api/ai/guard', () => {
  it('JSON rusak => 400 (bukan 500)', async () => {
    const { POST } = await load<Handler>('@/app/api/ai/guard/route');
    const r = await POST(req('{"kind": "service", "title":'));
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/JSON yang valid/);
  });
  it('skema salah => 400 dengan detail', async () => {
    const { POST } = await load<Handler>('@/app/api/ai/guard/route');
    for (const body of [{ kind: 'hack', title: 'x' }, { kind: 'service' }, { kind: 'service', title: 'x', extra: 1 }, [], null]) {
      const r = await POST(req(body));
      expect(r.status).toBe(400);
    }
  });
  it('payload terlalu besar => 413', async () => {
    const { POST } = await load<Handler>('@/app/api/ai/guard/route');
    const r = await POST(req({ kind: 'service', title: 'x', description: 'a'.repeat(70_000) }));
    expect(r.status).toBe(413);
  });
  it('pelanggaran aturan ditolak (fail-closed) tanpa memanggil AI', async () => {
    const { POST } = await load<Handler>('@/app/api/ai/guard/route');
    const r = await POST(req({ kind: 'service', title: 'Slot gacor dijamin menang', description: '' }));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: false, source: 'rules' });
  });
  it('konten legal diterima (mode tanpa Gemini)', async () => {
    const { POST } = await load<Handler>('@/app/api/ai/guard/route');
    const r = await POST(req({ kind: 'request', title: 'Cuci AC 2 unit', description: 'AC kurang dingin' }));
    expect(await r.json()).toMatchObject({ ok: true, source: 'rules', logged: false });
  });
  it('Gemini galat + AI_GUARD_FAIL_MODE=closed => 503 dan ditolak', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'kunci-palsu');
    vi.stubEnv('AI_GUARD_FAIL_MODE', 'closed');
    vi.doMock('@/lib/server-ai', async (orig) => ({ ...(await orig<typeof ServerAi>()), askJson: vi.fn().mockRejectedValue(new Error('timeout')) }));
    const { POST } = await load<Handler>('@/app/api/ai/guard/route');
    const r = await POST(req({ kind: 'service', title: 'Cuci AC panggilan', description: '' }));
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({ ok: false, source: 'unavailable' });
    vi.doUnmock('@/lib/server-ai');
  });
  it('Gemini galat + mode bawaan (open) => diterima & ditandai degraded', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'kunci-palsu');
    vi.doMock('@/lib/server-ai', async (orig) => ({ ...(await orig<typeof ServerAi>()), askJson: vi.fn().mockRejectedValue(new Error('timeout')) }));
    const { POST } = await load<Handler>('@/app/api/ai/guard/route');
    const r = await POST(req({ kind: 'service', title: 'Cuci AC panggilan', description: '' }));
    expect(await r.json()).toMatchObject({ ok: true, degraded: true });
    vi.doUnmock('@/lib/server-ai');
  });
  it('output Gemini yang tidak sesuai skema tidak dipercaya', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'kunci-palsu');
    vi.stubEnv('AI_GUARD_FAIL_MODE', 'closed');
    vi.doMock('@/lib/server-ai', async (orig) => ({ ...(await orig<typeof ServerAi>()), askJson: vi.fn().mockResolvedValue({ ok: 'yes' }) }));
    const { POST } = await load<Handler>('@/app/api/ai/guard/route');
    const r = await POST(req({ kind: 'service', title: 'Cuci AC panggilan', description: '' }));
    expect(r.status).toBe(503);
    vi.doUnmock('@/lib/server-ai');
  });
});

describe('autentikasi & rate limit', () => {
  it('mode live tanpa Bearer token => 401', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://contoh.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
    for (const p of ['@/app/api/ai/guard/route', '@/app/api/ai/listing/route', '@/app/api/ai/match/route']) {
      const { POST } = await load<Handler>(p);
      const r = await POST(req({ kind: 'service', title: 'x', text: 'x', query: 'x' }));
      expect(r.status).toBe(401);
    }
  });
  it('mode live dengan token tidak valid => 401', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://contoh.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
    vi.doMock('@/lib/server/supabaseServer', async (orig) => ({
      ...(await orig<typeof SupabaseServer>()),
      serverAnon: () => ({ auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: new Error('invalid JWT') }) } }),
    }));
    const { POST } = await load<Handler>('@/app/api/ai/guard/route');
    const r = await POST(req({ kind: 'service', title: 'x' }, { authorization: 'Bearer palsu' }));
    expect(r.status).toBe(401);
    vi.doUnmock('@/lib/server/supabaseServer');
  });
  it('mode live dengan token valid diproses (dan dibatasi per pengguna)', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://contoh.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
    vi.doMock('@/lib/server/supabaseServer', async (orig) => ({
      ...(await orig<typeof SupabaseServer>()),
      serverAnon: () => ({ auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null }) } }),
    }));
    const { POST } = await load<Handler>('@/app/api/ai/listing/route');
    const codes: number[] = [];
    for (let i = 0; i < 9; i++) codes.push((await POST(req({ text: 'saya tukang cat rumah dan ruko' }, { authorization: 'Bearer ok', 'x-forwarded-for': `1.1.1.${i}` }))).status);
    expect(codes.slice(0, 8).every((c) => c === 200)).toBe(true);
    expect(codes[8]).toBe(429); // batas 8/menit PER PENGGUNA, walau IP berganti
    vi.doUnmock('@/lib/server/supabaseServer');
  });
  it('mode demo dibatasi per IP dengan header Retry-After', async () => {
    const { POST } = await load<Handler>('@/app/api/ai/match/route');
    let last: Response | null = null;
    for (let i = 0; i < 13; i++) last = await POST(req({ query: 'atap bocor', services: [] }, { 'x-forwarded-for': '9.9.9.9' }));
    expect(last!.status).toBe(429);
    expect(Number(last!.headers.get('retry-after'))).toBeGreaterThan(0);
  });
});

describe('/api/ai/listing & /api/ai/match', () => {
  it('listing: teks terlalu pendek => 400', async () => {
    const { POST } = await load<Handler>('@/app/api/ai/listing/route');
    expect((await POST(req({ text: 'cat' }))).status).toBe(400);
  });
  it('listing simulasi hanya mengembalikan layanan valid', async () => {
    const { POST } = await load<Handler>('@/app/api/ai/listing/route');
    const j = await (await POST(req({ text: 'saya teknisi ac, bisa cuci ac dan servis kulkas' }))).json();
    expect(j.simulated).toBe(true);
    expect(j.items).toContain('Cuci & Servis AC');
  });
  it('match: skema katalog divalidasi dan ranked_ids hanya dari katalog', async () => {
    const { POST } = await load<Handler>('@/app/api/ai/match/route');
    expect((await POST(req({ query: 'cuci ac', services: [{ id: 's1' }] }))).status).toBe(400);
    const services = [
      { id: 's1', title: 'Cuci AC Depok', categories: ['Servis Elektronik'], items: ['Cuci & Servis AC'], tags: ['ac'], mode: 'ONSITE', city: 'Depok', rating: 4.8 },
      { id: 's2', title: 'Desain Logo', categories: ['Desain Grafis & Kreatif'], items: ['Desain Logo & Identitas Merek'], tags: [], mode: 'REMOTE', city: '' },
    ];
    const j = await (await POST(req({ query: 'ac saya bocor perlu cuci ac', services }))).json();
    expect(j.ranked_ids[0]).toBe('s1');
    expect(j.ranked_ids).not.toContain('s2');
  });
});
