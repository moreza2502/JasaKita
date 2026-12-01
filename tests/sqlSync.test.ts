import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = (f: string) => readFileSync(path.resolve(__dirname, '..', 'supabase', f), 'utf8');
const schema = read('schema.sql');
const v3 = read('update-v3.sql');
const v3Body = v3.slice(v3.indexOf('create extension if not exists pgcrypto;')).trim();

describe('sinkronisasi SQL', () => {
  it('schema.sql memuat isi update-v3.sql persis (instalasi baru = upgrade)', () => {
    expect(schema).toContain(v3Body);
  });
  it('pencabutan EXECUTE dari anon berada SETELAH grant execute massal', () => {
    const lastGrant = schema.lastIndexOf('grant execute on all functions in schema public to anon, authenticated;');
    const revoke = schema.lastIndexOf('revoke execute on function public.get_contact_for_interaction(uuid) from public, anon;');
    expect(lastGrant).toBeGreaterThan(0);
    expect(revoke).toBeGreaterThan(lastGrant);
  });
  it('kebijakan contacts terbuka (using (true)) tidak tersisa di file mana pun', () => {
    for (const f of [schema, v3]) expect(f).not.toMatch(/policy contacts_read[^;]*using \(true\)/i);
  });
  it('klien tidak lagi boleh menulis mod_logs', () => {
    expect(schema).not.toMatch(/create policy modlogs_insert/i);
    expect(v3).toMatch(/drop policy if exists modlogs_insert/i);
  });
});
