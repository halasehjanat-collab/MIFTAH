import { createServerFn } from '@tanstack/react-start';
import { createPublicSupabase, LOVABLE_AI_MODEL, LOVABLE_AI_URL } from './public-supabase';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

/** Published listings' photos (and stored fingerprints), so new uploads can be checked for duplicates. */
export const listSitePhotos = createServerFn({ method: 'GET' }).handler(async () => {
  const client = createPublicSupabase();
  const { data, error } = await client.from('properties').select('id,title,images,building_info').eq('status', 'published').limit(500);
  if (error) throw new Error('Could not load listings');
  return (data ?? []).map(row => {
    const info = (row.building_info ?? {}) as { imageHashes?: unknown };
    const imageHashes = Array.isArray(info.imageHashes) ? info.imageHashes.filter((hash): hash is string => typeof hash === 'string' && /^[0-9a-f]{16}$/.test(hash)) : [];
    return { id: row.id, title: row.title, images: row.images, imageHashes };
  });
});

export type AiPhotoResult =
  | { available: false; reason: 'not-configured' | 'busy' | 'failed' }
  | { available: true; isPropertyPhoto: boolean; subject: string; shows: string; aiGenerated: 'no' | 'possible' | 'likely'; signs: string };

const PROMPT = `You review photos a landlord uploads to a real-estate listing website in Jerusalem.
Answer ONLY with JSON: {"is_property_photo": boolean, "subject": "interior"|"exterior"|"building"|"view"|"floor_plan"|"other", "shows": "<max 12 words, English>", "ai_generated": "no"|"possible"|"likely", "signs": "<max 15 words, English>"}.
is_property_photo is true for rooms, kitchens, bathrooms, balconies, the building, its entrance, the street or view from the home, and floor plans. It is false for people, pets, food, products, screenshots, memes, documents, logos or unrelated scenes.
ai_generated: judge only from visible evidence (impossible geometry, melted details, garbled text, inconsistent lighting). Normal phone-camera photos and ordinary brightness or colour edits are "no". Use "likely" only with clear evidence.`;

/** Asks Lovable AI whether a photo shows the property and whether it looks AI-generated. Signed-in users only. */
export const checkPhotoWithAi = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { image: string }) => {
    if (typeof data?.image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(data.image) || data.image.length > 1_500_000) throw new Error('Invalid image');
    return data;
  })
  .handler(async ({ data }): Promise<AiPhotoResult> => {
    const apiKey = process.env['LOVABLE_API_KEY'];
    if (!apiKey) return { available: false, reason: 'not-configured' };
    try {
      const response = await fetch(LOVABLE_AI_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: LOVABLE_AI_MODEL,
          messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: data.image } }] }],
          response_format: { type: 'json_object' },
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status === 429 || response.status === 402) return { available: false, reason: 'busy' };
      if (!response.ok) return { available: false, reason: 'failed' };
      const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const text = (json.choices?.[0]?.message?.content ?? '').replace(/^```(?:json)?\s*|\s*```$/g, '');
      const answer = JSON.parse(text) as Record<string, unknown>;
      const aiGenerated = answer['ai_generated'] === 'likely' || answer['ai_generated'] === 'possible' ? answer['ai_generated'] : 'no';
      return {
        available: true,
        isPropertyPhoto: answer['is_property_photo'] !== false,
        subject: String(answer['subject'] ?? 'other').slice(0, 20),
        shows: String(answer['shows'] ?? '').slice(0, 120),
        aiGenerated,
        signs: String(answer['signs'] ?? '').slice(0, 160),
      };
    } catch {
      return { available: false, reason: 'failed' };
    }
  });
