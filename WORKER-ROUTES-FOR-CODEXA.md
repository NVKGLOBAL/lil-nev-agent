# Worker routes prepared for CODEXA (Lil Nev gap-close, 2026-12-12)

Lil Nev did NOT touch `worker.js` (parallel CODEXA agent owns it). These are
the exact additions needed to close the remaining server gates. Each needs
NvK's go where money/secrets are involved.

## 1. AI video — POST /video/generate (PAID, needs spend approval)
Cloudflare's AI catalog now lists third-party text-to-video models
(HappyWan Prime, Seedance 2.0, Wan-class; docs: developers.cloudflare.com/ai/models/).
Third-party reporting puts Wan-class pricing around $0.05/sec at 480p —
**verify exact model ID + price in the Cloudflare dashboard before wiring;
do not trust this note for billing.** A 5s clip ≈ $0.25+ per generation, so
this needs NvK's explicit spend approval + a per-user rate limit before it
ships. Until then Lil Nev ships labeled procedural video.

Route sketch (confirm model ID/input schema in dashboard first):

```js
if (url.pathname === '/video/generate') {
  if (request.method === 'OPTIONS') return cors204();
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  // TODO gate: entitlement check (paid tier) + rate limit BEFORE any spend.
  let body; try { body = await request.json(); } catch { return aiJsonResponse({ error: 'invalid_json' }, 400); }
  const prompt = String(body.prompt || '').slice(0, 1000);
  if (!prompt) return aiJsonResponse({ error: 'invalid_request', message: 'Provide a prompt.' }, 400);
  const result = await env.AI.run('<CONFIRMED_VIDEO_MODEL_ID>', {
    prompt: prompt + '. Flower of Life and Buga sphere geometry only. No hexagram, no six-pointed star. Letters NVK only if any text.',
    duration: 5, aspect_ratio: '9:16',
  });
  // Return bytes or a signed URL per the model's actual output shape;
  // label provider/model/borrowed in headers like /image/generate does.
  return new Response(result, { headers: { 'Content-Type': 'video/mp4',
    'Access-Control-Allow-Origin': '*', 'X-Video-Provider': 'workers-ai-third-party',
    'Access-Control-Expose-Headers': 'X-Video-Provider' } });
}
```

Client is ready to swap: `makeProceduralVideo` in gaps.js is the single
seam; try `/video/generate` first, fall back to procedural, label either way.

## 2. Meta/Instagram token exchange — POST /oauth/meta/exchange
Meta requires the app secret for code→token exchange; the secret must live
in Worker secrets (`wrangler secret put META_APP_SECRET`), never in the
page. Also gated on Meta app review for instagram content publishing.

```js
if (url.pathname === '/oauth/meta/exchange') {
  if (request.method === 'OPTIONS') return cors204();
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!env.META_APP_ID || !env.META_APP_SECRET)
    return aiJsonResponse({ error: 'not_configured', message: 'Meta app not configured on this Worker.' }, 503);
  let body; try { body = await request.json(); } catch { return aiJsonResponse({ error: 'invalid_json' }, 400); }
  const u = new URL('https://graph.facebook.com/v21.0/oauth/access_token');
  u.search = new URLSearchParams({ client_id: env.META_APP_ID, client_secret: env.META_APP_SECRET,
    redirect_uri: String(body.redirect_uri || ''), code: String(body.code || '') });
  const r = await fetch(u);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token)
    return aiJsonResponse({ error: 'exchange_failed', message: 'Meta rejected the exchange.' }, 502);
  return aiJsonResponse({ ok: true, access_token: j.access_token, expires_in: j.expires_in || null }, 200);
}
```

NvK steps: developers.facebook.com → create app → add Instagram/Facebook
Login products → submit for review (instagram_business_content_publish) →
give app ID + secret via `wrangler secret put` (never chat).

## 3. True scheduled push — POST /push/subscribe + cron trigger
Minute-accurate reminders with the app closed need Web Push: VAPID keypair
in Worker secrets, subscription stored in KV under the same per-user
SHA-256 scope as /memory, and a Cron Trigger (`[triggers] crons = ["* * * * *"]`)
that sends due notifications. iOS requires installed PWA (16.4+).
Client side is ready to add `pushManager.subscribe` once the route exists;
periodic-sync backup already ships in sw.js with honest ~12h labeling.

## Already live and now used by Lil Nev (no change needed)
- `POST /voice/transcribe` (Whisper, borrowed) — hold-to-talk fallback wired.
- `/memory/save|get|list|delete` (KV, per-user key scope) — opt-in sync wired.
- `/search`, `/fetch`, `/image/generate`, `/ai/generate`, `/ai/status`.
