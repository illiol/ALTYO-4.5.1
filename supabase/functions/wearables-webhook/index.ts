// Supabase Edge Function: Unified Webhook Receiver (Strava, Garmin, Polar, Suunto, Coros, Oura, Whoop, Withings)
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  const url = new URL(req.url);
  const provider = url.searchParams.get('provider') || 'unknown';

  // Strava & Fitbit webhook verification challenge (GET)
  if (req.method === 'GET') {
    const challenge = url.searchParams.get('hub.challenge');
    if (challenge) {
      return new Response(JSON.stringify({ 'hub.challenge': challenge }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('OK', { status: 200 });
  }

  const event = await req.json().catch(() => ({}));
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  // Queue or immediately process event payload per provider
  console.log(`[Webhook:${provider}]`, JSON.stringify(event).slice(0, 500));

  return new Response(JSON.stringify({ received: true, provider }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
