// Supabase Edge Function: Unified OAuth2 Callback & Token Exchange
// Deploy: supabase functions deploy wearables-oauth
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const TOKEN_ENDPOINTS: Record<string, string> = {
  strava: 'https://www.strava.com/oauth/token',
  garmin: 'https://diauth.garmin.com/di-oauth2-service/oauth/token',
  polar: 'https://polarremote.com/v2/oauth2/token',
  suunto: 'https://cloudapi-oauth.suunto.com/oauth/token',
  coros: 'https://open.coros.com/oauth2/accesstoken',
  fitbit_google_health: 'https://api.fitbit.com/oauth2/token',
  withings: 'https://wbsapi.withings.net/v2/oauth2',
  oura: 'https://api.ouraring.com/oauth/token',
  whoop: 'https://api.prod.whoop.com/oauth/oauth2/token',
  wahoo: 'https://api.wahooligan.com/oauth/token',
  ultrahuman: 'https://partner.ultrahuman.com/oauth/token',
};

serve(async (req) => {
  const url = new URL(req.url);
  const provider = url.searchParams.get('provider') || '';
  const code = url.searchParams.get('code') || '';
  const userId = url.searchParams.get('state') || '';

  if (!TOKEN_ENDPOINTS[provider] || !code) {
    return new Response(JSON.stringify({ error: 'Invalid provider or authorization code' }), { status: 400 });
  }

  const prefix = provider.toUpperCase();
  const clientId = Deno.env.get(`${prefix}_CLIENT_ID`) ?? '';
  const clientSecret = Deno.env.get(`${prefix}_CLIENT_SECRET`) ?? '';
  const redirectUri = `${Deno.env.get('PUBLIC_FUNCTIONS_URL')}/wearables-oauth?provider=${provider}`;

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
  });
  if (provider === 'withings') body.set('action', 'requesttoken');

  const tokenRes = await fetch(TOKEN_ENDPOINTS[provider], {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const tokenJson = await tokenRes.json();

  const payload = tokenJson.body ?? tokenJson; // Withings wraps in .body
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  await supabase.from('wearable_connections').upsert({
    user_id: userId,
    provider,
    provider_user_id: String(payload.athlete?.id ?? payload.user_id ?? payload.userid ?? ''),
    access_token: payload.access_token,
    refresh_token: payload.refresh_token,
    expires_at: payload.expires_at
      ? new Date(payload.expires_at * 1000).toISOString()
      : payload.expires_in
      ? new Date(Date.now() + payload.expires_in * 1000).toISOString()
      : null,
    status: 'active',
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,provider' });

  return new Response(JSON.stringify({ connected: true, provider }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
