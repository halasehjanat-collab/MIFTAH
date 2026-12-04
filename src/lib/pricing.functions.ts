import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { createPublicSupabase, LOVABLE_AI_MODEL, LOVABLE_AI_URL } from './public-supabase';
import type { Comparable } from './darna-pricing';

/** Published listings as price comparables (no owner data). */
export const listPublishedComparables = createServerFn({ method: 'GET' }).handler(async (): Promise<Comparable[]> => {
  const { data, error } = await createPublicSupabase()
    .from('properties')
    .select('id,title,neighborhood,operation,price,rooms,area,building_info,is_demo')
    .eq('status', 'published')
    .limit(1000);
  if (error) throw new Error('Could not load listings');
  return (data ?? []).flatMap(row => {
    const type = (row.building_info as { type?: unknown } | null)?.type;
    if (row.operation !== 'rent' && row.operation !== 'buy') return [];
    return [{ id: row.id, title: row.title, neighborhood: row.neighborhood, operation: row.operation, type: typeof type === 'string' ? type : 'apartment', rooms: Number(row.rooms) || 0, area: Number(row.area) || 0, price: Number(row.price) || 0, demo: !!row.is_demo }];
  });
});

type ExplainInput = {
  lang: 'ar' | 'en' | 'he';
  listing: { operation: 'rent' | 'buy'; type: string; neighborhood: string; rooms: number; bathrooms: number; area: number; amenities: string[]; description: string };
  suggestion: { low: number; mid: number; high: number; confidence: string; demoOnly: boolean };
  comparables: { neighborhood: string; type: string; rooms: number; area: number; price: number }[];
};
export type PriceExplanation = { available: true; text: string } | { available: false; reason: 'not-configured' | 'busy' | 'failed' };

const LANGUAGE = { ar: 'Arabic', en: 'English', he: 'Hebrew' } as const;

/** Lovable AI explains the suggested range in plain words. It must not change the numbers. Signed-in users only. */
export const explainPriceSuggestion = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: ExplainInput) => {
    if (!data || !['ar', 'en', 'he'].includes(data.lang) || !data.listing || !data.suggestion || !Array.isArray(data.comparables)) throw new Error('Invalid input');
    return {
      ...data,
      listing: { ...data.listing, description: String(data.listing.description ?? '').slice(0, 1500), amenities: (data.listing.amenities ?? []).slice(0, 30).map(String) },
      comparables: data.comparables.slice(0, 8),
    };
  })
  .handler(async ({ data }): Promise<PriceExplanation> => {
    const apiKey = process.env['LOVABLE_API_KEY'];
    if (!apiKey) return { available: false, reason: 'not-configured' };
    const currency = data.listing.operation === 'rent' ? 'ILS per month' : 'ILS';
    const prompt = `You help a landlord on MIFTAH, a Jerusalem property website, set an asking price.
A comparison with similar listings on the site suggested ${data.suggestion.mid} ${currency} (range ${data.suggestion.low}–${data.suggestion.high}, confidence: ${data.suggestion.confidence}${data.suggestion.demoOnly ? ', based only on demo listings' : ''}).
The listing: ${JSON.stringify(data.listing)}
Listings it was compared with: ${JSON.stringify(data.comparables)}
Write 3 short sentences in ${LANGUAGE[data.lang]}: why the range is where it is, and which details of THIS listing (amenities, size, rooms, description) could justify asking nearer the low or the high end.
Do not invent market statistics or new numbers outside the given range. Do not use markdown.`;
    try {
      const response = await fetch(LOVABLE_AI_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: LOVABLE_AI_MODEL, messages: [{ role: 'user', content: prompt }] }),
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status === 429 || response.status === 402) return { available: false, reason: 'busy' };
      if (!response.ok) return { available: false, reason: 'failed' };
      const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const text = (json.choices?.[0]?.message?.content ?? '').trim().slice(0, 1200);
      return text ? { available: true, text } : { available: false, reason: 'failed' };
    } catch {
      return { available: false, reason: 'failed' };
    }
  });
