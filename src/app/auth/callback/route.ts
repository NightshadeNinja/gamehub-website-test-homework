import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * Email-confirmation landing route.
 *
 * Supabase redirects here with `#access_token=...&refresh_token=...` in the URL
 * fragment (type=signup / magiclink / recovery). Fragments never reach the
 * server, so this route only exchanges `?code=...` (PKCE flow, which is what
 * @supabase/ssr uses) and then hands the browser to the real destination.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  // `next` is only allowed to be an internal path, to avoid open redirects.
  const nextParam = searchParams.get('next') ?? '/';
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/';

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(
    `${origin}/login?error=${encodeURIComponent('連結無效或已過期，請重新登入')}`
  );
}
