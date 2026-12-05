// TEMPORARY diagnostic route. Reports whether env vars look right. Remove after debugging.
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  let urlHost: string | null = null;
  if (url) {
    try {
      urlHost = new URL(url).host;
    } catch {
      urlHost = 'INVALID URL';
    }
  }

  let supabaseHealth = 'not tested';
  if (url && key && urlHost && urlHost !== 'INVALID URL') {
    try {
      const res = await fetch(new URL('/auth/v1/health', url), { headers: { apikey: key } });
      supabaseHealth = 'HTTP ' + res.status;
    } catch {
      supabaseHealth = 'fetch failed';
    }
  }

  return Response.json({
    urlSet: Boolean(url),
    urlHost,
    urlHasExtraWhitespaceOrQuotes: url ? url !== url.trim() || url.includes('\'') || url.includes('\"') : null,
    keySet: Boolean(key),
    keyLength: key ? key.length : 0,
    keyStartsWith: key ? key.slice(0, 15) : null,
    keyHasExtraWhitespaceOrQuotes: key ? key !== key.trim() || key.includes('\'') || key.includes('\"') : null,
    supabaseHealth,
  });
}
