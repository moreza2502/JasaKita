import type { Order, Profile } from '@/lib/types';

export const NOW = new Date('2026-12-01T08:00:00.000Z').getTime();
export const daysAgo = (d: number) => new Date(NOW - d * 864e5).toISOString();

export function profile(x: Partial<Profile> = {}): Profile {
  return {
    id: 'u1', full_name: 'Budi Santoso', avatar_url: 'https://x/a.jpg', bio: 'Tukang bangunan berpengalaman',
    province: 'Jawa Barat', city: 'Kota Depok', district: 'Beji', social_url: 'https://instagram.com/budi',
    wa_verified: true, status: 'ACTIVE', is_admin: false, completed_orders: 0, rating_sum: 0, rating_count: 0,
    created_at: daysAgo(400), ...x,
  };
}
export const BUYER = 'buyer-1', PROVIDER = 'prov-1', STRANGER = 'x-9';
export function order(x: Partial<Order> = {}): Order {
  return {
    id: 'o1', title: 'Cuci AC 2 unit', service_id: 's1', request_id: null, buyer_id: BUYER, provider_id: PROVIDER,
    pricing_model: 'PROJECT', agreed_price: 170000, dp_percent: 0, payment_terms: 'Lunas setelah selesai', scope: 'Cuci 2 unit AC split',
    warranty_days: 14, warranty_desc: 'Garansi 14 hari', status: 'AGREEMENT', buyer_ok: true, provider_ok: false,
    done_at: null, warranty_ends_at: null, claim_note: '', rating: null, review: '', created_at: daysAgo(3), ...x,
  };
}
