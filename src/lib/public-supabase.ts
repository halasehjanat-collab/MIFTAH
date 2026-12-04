import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

/** Read-only client with the publishable key, for server functions that read published listings. Call only inside handlers. */
export function createPublicSupabase() {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error('Property service unavailable');
  return createClient<Database>(url, key, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
        headers.set('apikey', key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export const LOVABLE_AI_URL = 'https://ai.gateway.lovable.dev/v1/chat/completions';
export const LOVABLE_AI_MODEL = 'google/gemini-2.5-flash';
