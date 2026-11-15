// youtube-match — searches YouTube for the official video of some songs.
// Administrators only. The YouTube Data API key stays on the server
// (secret YOUTUBE_API_KEY); the browser only receives the candidates, which
// the administrator reviews before anything is saved.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const ALLOWED_ORIGINS = new Set([
  'https://jubilate-deo.it', 'https://www.jubilate-deo.it', 'https://ambrogiocorti.github.io',
  'http://localhost:5173', 'http://localhost:4173',
]);
const MAX_QUERIES = 10;

function cors(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.has(origin) ? origin : 'https://jubilate-deo.it',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

const decode = (s: string) => s.replace(/&(amp|quot|#39|lt|gt);/g, (_, e) => ({ amp: '&', quot: '"', '#39': "'", lt: '<', gt: '>' } as Record<string, string>)[e]);

Deno.serve(async (req) => {
  const headers = { ...cors(req.headers.get('Origin')), 'Content-Type': 'application/json' };
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  const fail = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers });
  if (req.method !== 'POST') return fail(405, 'method');

  const auth = req.headers.get('Authorization') ?? '';
  const url = Deno.env.get('SUPABASE_URL')!;
  const service = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: u } = await service.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
  if (!u?.user) return fail(401, 'auth');
  const { data: roles } = await service.from('user_roles').select('id')
    .eq('user_id', u.user.id).eq('role', 'admin').is('revoked_at', null).limit(1);
  if (!roles?.length) return fail(403, 'admin');

  const key = Deno.env.get('YOUTUBE_API_KEY');
  if (!key) return fail(500, 'key');

  let body: { queries?: { id: string; q: string }[] };
  try { body = await req.json(); } catch { return fail(400, 'json'); }
  const queries = (body.queries ?? []).filter((x) => typeof x?.id === 'string' && typeof x?.q === 'string' && x.q.trim())
    .slice(0, MAX_QUERIES);

  const results: Record<string, unknown> = {};
  for (const { id, q } of queries) {
    const p = new URLSearchParams({
      part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '4',
      regionCode: 'IT', relevanceLanguage: 'it', q: q.slice(0, 200), key,
    });
    const r = await fetch(`https://www.googleapis.com/youtube/v3/search?${p}`);
    if (!r.ok) {
      const quota = r.status === 403;
      results[id] = { error: quota ? 'quota' : `youtube ${r.status}` };
      if (quota) break; // daily quota exhausted: no point in going on
      continue;
    }
    const j = await r.json();
    results[id] = {
      candidates: (j.items ?? []).map((it: any) => ({
        videoId: it.id?.videoId,
        title: decode(it.snippet?.title ?? ''),
        channel: decode(it.snippet?.channelTitle ?? ''),
        thumbnail: it.snippet?.thumbnails?.default?.url ?? null,
      })).filter((c: { videoId?: string }) => c.videoId),
    };
  }
  return new Response(JSON.stringify({ results }), { headers });
});
