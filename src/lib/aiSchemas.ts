import { z } from 'zod';
import { MATCH_MAX_SERVICES } from './constants';

export { MATCH_MAX_SERVICES };

// ===== Skema input API (divalidasi di server; payload rusak => HTTP 400) =====
export const GuardInput = z.object({
  kind: z.enum(['service', 'request']),
  title: z.string().trim().min(1, 'Judul wajib diisi.').max(200),
  description: z.string().max(5000).default(''),
}).strict();

export const ListingInput = z.object({
  text: z.string().trim().min(10, 'Ceritakan keahlianmu minimal satu kalimat.').max(1500),
}).strict();

export const CatalogItem = z.object({
  id: z.string().min(1).max(64),
  title: z.string().max(200),
  categories: z.array(z.string().max(120)).max(20).default([]),
  items: z.array(z.string().max(160)).max(40).default([]),
  tags: z.array(z.string().max(60)).max(20).default([]),
  mode: z.enum(['ONSITE', 'REMOTE', 'BOTH']),
  city: z.string().max(120).default(''),
  provider: z.string().max(120).optional(),
  rating: z.number().min(0).max(5).optional(),
});
export const MatchInput = z.object({
  query: z.string().trim().min(4, 'Ceritakan kebutuhanmu lebih lengkap.').max(1000),
  services: z.array(CatalogItem).max(MATCH_MAX_SERVICES).default([]),
}).strict();

// ===== Skema output Gemini (tidak dipercaya mentah-mentah) =====
const PM = z.enum(['HOURLY', 'DAILY', 'PROJECT']);
export const GuardAiOutput = z.object({ ok: z.boolean(), reason: z.string().max(500).optional().default('') });
export const ListingAiOutput = z.object({
  items: z.array(z.string()).max(10).catch([]),
  title: z.string().max(120).catch(''),
  description: z.string().max(2000).catch(''),
  pricing_models: z.array(PM).max(3).catch(['PROJECT']),
  tags: z.array(z.string().max(60)).max(10).catch([]),
  warranty_suggestion: z.string().max(300).catch(''),
});
export const MatchAiOutput = z.object({
  summary: z.string().max(600).catch(''),
  categories: z.array(z.string()).max(5).catch([]),
  items: z.array(z.string()).max(5).catch([]),
  pricing_model: PM.catch('PROJECT'),
  pricing_reason: z.string().max(300).catch(''),
  warranty_advice: z.string().max(400).catch(''),
  ranked_ids: z.array(z.string()).max(10).catch([]),
});

// ===== Tipe respons (dipakai klien) =====
export type PricingModelT = z.infer<typeof PM>;
export interface GuardVerdict { ok: boolean; reason: string; source: 'rules' | 'gemini' | 'unavailable' | 'client'; degraded?: boolean; logged?: boolean }
export type ListingSuggestion = z.infer<typeof ListingAiOutput> & { simulated: boolean };
export type MatchResult = z.infer<typeof MatchAiOutput> & { simulated: boolean };
export type CatalogItemT = z.infer<typeof CatalogItem>;
export interface ApiError { error: string; issues?: { path: string; message: string }[] }
