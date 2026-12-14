# Lil Nev — your friendly front door to CODEXA

Lil Nev is the friendly face and companion of the NVK ecosystem — the front
door you talk to first. **CODEXA is the deep brain** behind it:
https://codexa.nvkglobal.workers.dev/ — Lil Nev already runs on CODEXA Worker
tools (owned Prototype-01 brain, borrowed voice labeled). Start here, go deep
there. There is no bundle checkout yet and none is claimed; pricing is
unchanged ($20/month single tier, checkout staged, no payment taken).

Built 2026-12-12 in its own repo, cloning the NVK assistant's avatar and
feature set. It supersedes the older NVK Agent: `nvkglobal.github.io/nvk-agent`
now redirects here (that repo is archived, not deleted).

**Live:** https://nvkglobal.github.io/lil-nev-agent/ (GitHub Pages, served from `main` root — no build step)

## What's real in this build

| Feature | Status | How |
|---|---|---|
| Avatar presence (idle / working / speaking) | Works | Current NVK avatar stills embedded as data URIs in `assets.js` (connector is text-only; animated video originals stay in the workspace until a web upload) |
| Chat | Works | Cloudflare 8B via the CODEXA Worker — **borrowed, labeled on every reply** |
| Sovereign mode | Works | Prototype-01 brain (**owned**) only; no external model |
| Voice call | Works | Device speech recognition + spoken replies, typed fallback where recognition is unavailable (honest, no fake listening) |
| Image generation | Works | "Make an image of …" routes to the Worker's image endpoint; provider named on every image (third-party, borrowed) |
| Memory | Works | Browser-local (localStorage), recalled into chat |
| Money math | Works | Deterministic calculator in `app.js` — the model never does money math |
| Agent task runs | Works | Plans steps, runs the real tools, shows each result |
| Panels / tool registry | Works | Every tool labeled works / not connected |
| Settings: avatar + background pickers | Works | Saved in browser; Flower of Life + Buga sphere background drawn on canvas |
| Suggestions | Works | One-tap starter prompts |
| BYOK | Works | Your own OpenAI-compatible key/endpoint, stored only in your browser. No Gemini. |
| Web search | Not connected | Labeled as such; never invents results |
| Checkout | Staged | $20/month single tier, unchanged; part of the NVK ecosystem alongside CODEXA, but no bundle checkout exists yet; no payment taken in this build |

## Rules honored

- **Logo law:** letters NVK only. No triangle-infinity-in-circle mark anywhere.
- **Sacred geometry:** Flower of Life + Buga sphere only; image prompts explicitly ban hexagram / six-pointed star.
- **Nothing fake:** borrowed model and third-party images are labeled; failures surface plainly.
- Free by default, BYOK opt-in, no Gemini API.

## Files

- `index.html` — page shell
- `styles.css` — theme
- `app.js` — all logic (chat, voice, image routing, memory, calculator, agent runs, settings)
- `assets.js` — embedded avatar stills (idle, working, armor, orb)
- `osview.js` / `osview.css` — NVK OS visual layer: dock, draggable windows over real sections, Classic view preserved
- `os3d.js` — real 3D OS View (three.js): NVK orb, Flower of Life + Buga sphere geometry, section/capability node web, Order/Chaos-driven; lazy-loaded only in OS View, 2D fallback if WebGL fails
- `vendor/three.module.min.js` — three.js r187 subset build (tree-shaken from npm `three@0.187.0`, MIT, license in `vendor/THREE-LICENSE.txt`); vendored locally, no CDN

## Sprint 2026-12-12 (gap-close)
Added: web search + fetch (CODEXA Worker, degraded-labeled), browser file workspace,
JS code sandbox, reminders (in-app + notifications, honest limits), procedural
canvas-motion video (labeled, not an AI video model), NVK knowledge pack + profile +
persistent conversation memory, Accounts panel with real not-connected status,
TTS hardening with tap-to-hear + diagnostics, PWA manifest + service worker
(shell cached, API never cached). Still held: server computer/browser, real OAuth
accounts, AI video model, sovereign hosting, checkout.

## Gap-close round 2 (2026-12-12 evening)
Added (`gaps.js`): opt-in server memory sync to CODEXA Worker KV under a
device-generated per-user key (export/import for other devices); Whisper
hold-to-talk transcribe fallback (borrowed, labeled) for browsers without
speech recognition; search retry/shorter-query fallback + "open result N";
periodic-sync reminder backup where genuinely supported (~12h granularity,
labeled) with SW notification handling; Gmail OAuth PKCE connect flow wired
to the credential gate (needs the user's own Google client ID; read-only,
token AES-GCM encrypted on device) + "check my email"; Meta app-ID capture
with server-exchange gate labeled; BYOK live test ping with honest error
path; 9s vertical multi-scene procedural video (title / motion-path image /
outro + generated WebAudio tone music, downloadable, labeled); offline
message queue; diagnostics panel with real endpoint checks + error log.
Still gated (exact routes prepared in WORKER-ROUTES-FOR-CODEXA.md): AI video
model (Cloudflare catalog has third-party text-to-video, paid per second —
needs spend approval + Worker route), Instagram posting (Meta review +
server secret exchange), true push scheduling (VAPID + cron), checkout.

## Limit round 2026-12-13 (`limit.js`)
Pushed to the static-site ceiling, CODEXA parity where the Worker allows:
streaming replies (real SSE, first-token time, stop button, labeled
fallback); Order/Chaos slider always visible (bar + call overlay) driving a
living Flower-of-Life/Buga background dramatically; CODEXA tab with live
dream of the day + Dreambloom art, Weaver proposal read-only mirror,
Prototype-20 brain tester (Fibonacci next term 21), live engine status,
CODEXA Pro checkout link + live plan check (entitlement fails closed until
the Stripe webhook secret is set — said plainly); persona depth (ranked
memory injected unprompted, `/forget`, "what do you remember");
approval-gated publishing queue with privacy scrub and copy/share/export
(no "posted" state exists); generated-panel runtime — data-defined panels,
schema-validated, text-only, allowlisted sources/actions, ready to render
Weaver-created panels when CODEXA serves `/panels/generated` (built-in
examples labeled built-in, import-your-own JSON included); onboarding job
sentence; avatar ring/breathing tied to the slider; PWA shell v5.
Tests: `node test-limit.mjs` (16 pure-helper tests) + jsdom boot test
against the live Worker (streaming, dream, brain 21, money $1,463.70).
Hard ceiling (needs server/credentials/money, gates labeled in-app):
Gmail OAuth client ID, Instagram Meta review + secret exchange, server
computer/browser, owned voice/image host budget, true push scheduling,
AI video spend approval.

## Crypto layer 2026-12-13 (`crypto.js`) — SIMULATION, counsel-gated
Wires the Dec 9, 2026 NVK Crypto Master PRD (utility A + Hybrid) into Lil Nev
as an **NVK Credits** tab + OS dock/3D window. **NVK is not minted, not
deployed, not for sale, and has no market price. Launch is not authorized;
the counsel gate stands.** Nothing in this layer mints, deploys, sells,
signs, or transfers anything.

Real: the USD-denominated dynamic-conversion math (services priced in USD,
NVK equivalent derived from a user-set *simulated* price — USD fixed, NVK
dynamic; deterministic, `node test-crypto.mjs`, 38 assertions incl. a
source guardrail that the only wallet RPC is `eth_requestAccounts`); the
browser-local simulated Cloud Credit meter; read-only wallet connect via
`window.ethereum` (address only, shown shortened, memory-only, never stored
or sent; no signing/transactions/balance reads).

Simulated/illustrative, labeled on every surface: Cloud Credits (no value,
cannot be bought), prepaid bundles ($5/$20/$50 → 500/2,000/5,000 credits at
1 credit = $0.01 reference), PRD illustrative service prices, simulated NVK
price. Gated stubs: treasury sweep (refuses — counsel + audit + authorized
deployment first), token itself, card on-ramp (Phase 2, licensed provider
only, never in-house exchange/custody). Offline/local CODEXA needs no
crypto, no wallet, no account — ever.
