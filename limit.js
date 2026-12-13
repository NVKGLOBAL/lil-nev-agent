"use strict";
/* Lil Nev limit round 2026-12-13 — push to the static-site ceiling.
   Parity with CODEXA wins, honest labels, nothing fake:
   - Streaming replies (real SSE from the CODEXA Worker, borrowed labeled,
     first-token time shown, stop button, non-streaming fallback labeled)
   - Order/Chaos slider: always visible (bar + call overlay), dramatically
     drives the living Flower-of-Life / Buga-sphere background
   - CODEXA dream of the day (live /dream/latest + Dreambloom art)
   - Weaver proposal mirror (read-only; sanction happens in CODEXA)
   - Prototype-20 brain (owned) sequence answers, labeled
   - Persona depth: ranked memory + profile injected unprompted, /forget
   - Publishing queue: approval-gated, privacy-scrubbed, export/share only —
     no "posted" state exists; channels honestly not connected
   - CODEXA Pro checkout link + live plan check (fails closed until the
     Stripe webhook secret exists — said plainly)
   - Generated-panel renderer: data-defined panels, schema-validated,
     text-only (no HTML/script ever), allowlisted data sources + actions.
     Ready for Weaver-created panels when CODEXA serves them; built-in
     examples are labeled built-in, never passed off as Weaver-made. */

/* ================= pure helpers (node-testable) ================= */
function parseSSEChunk(buffer) {
  // Returns {events:[{event,data}], rest} — data parsed as JSON when possible.
  const events = [];
  let rest = buffer;
  let idx;
  while ((idx = rest.indexOf("\n\n")) >= 0) {
    const block = rest.slice(0, idx);
    rest = rest.slice(idx + 2);
    let event = "message", data = "";
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) data += line.slice(5).trim();
    }
    if (!data) continue;
    let parsed = data;
    try { parsed = JSON.parse(data); } catch {}
    events.push({ event, data: parsed });
  }
  return { events, rest };
}

function privacyScrub(text) {
  // Returns {clean, hits:[kind]} — flags likely private data before queueing.
  const hits = [];
  let clean = String(text || "");
  const rules = [
    ["email", /[\w.+-]+@[\w-]+\.[\w.]+/g],
    ["phone", /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}/g],
    ["street address", /\b\d{1,6}\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:St|Street|Ave|Avenue|Blvd|Rd|Road|Dr|Drive|Ln|Lane|Ct|Court)\b/g],
    ["zip code", /\b\d{5}(?:-\d{4})?\b/g],
    ["card-like number", /\b(?:\d[ -]?){13,16}\b/g],
  ];
  for (const [kind, re] of rules) {
    if (re.test(clean)) { hits.push(kind); clean = clean.replace(re, "[removed: " + kind + "]"); }
  }
  return { clean, hits };
}

function rankMemories(facts, query, limit) {
  // Persona depth: keyword overlap first, then recency. Deterministic.
  const words = new Set(String(query || "").toLowerCase().split(/[^a-z0-9$]+/).filter(w => w.length > 2));
  return facts
    .map((fact, i) => {
      const fw = String(fact).toLowerCase().split(/[^a-z0-9$]+/);
      const overlap = fw.filter(w => words.has(w)).length;
      return { fact, score: overlap * 10 + i / Math.max(1, facts.length) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit || 8)
    .map(x => x.fact);
}

const PANEL_SOURCES = {
  "dream.latest": { url: "/dream/latest", label: "CODEXA dream (live)" },
  "ai.status": { url: "/ai/status", label: "CODEXA status (live)" },
};
const PANEL_BLOCK_TYPES = ["text", "metric", "list", "link", "button", "image"];
function validatePanel(def) {
  // Schema gate for data-defined panels. Anything outside the schema is
  // rejected whole — a generated panel can never inject HTML or script.
  const errs = [];
  if (!def || typeof def !== "object") return { ok: false, errs: ["not an object"] };
  if (!/^[\w-]{1,64}$/.test(def.id || "")) errs.push("id must be 1-64 word chars");
  if (typeof def.title !== "string" || !def.title || def.title.length > 120) errs.push("title required (<=120 chars)");
  if (def.source && !PANEL_SOURCES[def.source]) errs.push("source not allowlisted: " + def.source);
  if (!Array.isArray(def.blocks) || !def.blocks.length || def.blocks.length > 24) errs.push("blocks must be 1-24 items");
  for (const [i, b] of (def.blocks || []).entries()) {
    if (!b || !PANEL_BLOCK_TYPES.includes(b.type)) { errs.push("block " + i + ": type not allowed"); continue; }
    if (b.type === "text" && (typeof b.text !== "string" || b.text.length > 2000)) errs.push("block " + i + ": text <=2000 chars");
    if (b.type === "metric" && (typeof b.label !== "string" || typeof b.path !== "string" || !/^[\w.]+$/.test(b.path))) errs.push("block " + i + ": metric needs label + dotted path");
    if (b.type === "list" && (!Array.isArray(b.items) || b.items.some(x => typeof x !== "string" || x.length > 300))) errs.push("block " + i + ": list items must be short strings");
    if (b.type === "link" && (typeof b.label !== "string" || !/^https:\/\//.test(b.href || ""))) errs.push("block " + i + ": link needs label + https href");
    if (b.type === "button" && (typeof b.label !== "string" || typeof b.prompt !== "string" || b.prompt.length > 500)) errs.push("block " + i + ": button needs label + prompt <=500 chars");
    if (b.type === "image" && !/^https:\/\//.test(b.src || "")) errs.push("block " + i + ": image src must be https");
  }
  return { ok: errs.length === 0, errs };
}
function panelPath(obj, path) {
  return String(path).split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { parseSSEChunk, privacyScrub, rankMemories, validatePanel, panelPath, PANEL_SOURCES };
}
if (typeof document === "undefined") { /* node test mode: pure helpers only */ }
else {

/* ================= browser layer ================= */
const CHECKOUT_URL = "https://buy.stripe.com/fZueVdcvack6gvk6251Fe01";
const CODEXA_URL = "https://codexa.nvkglobal.workers.dev/";
let chaos = store.get("chaos", 32); // 0 = pure Order, 100 = pure Chaos
let dreamCache = null;
let streamAbort = null;

/* ---------- Order/Chaos slider: always visible, dramatic ---------- */
function sliderBar(id) {
  const wrap = document.createElement("div");
  wrap.className = "oc-bar";
  wrap.innerHTML =
    '<span class="oc-end oc-order">ORDER<small>Negentropy</small></span>' +
    '<input type="range" min="0" max="100" step="1" aria-label="Order Chaos slider — Entropy versus Negentropy">' +
    '<span class="oc-end oc-chaos">CHAOS<small>Entropy</small></span>' +
    '<span class="oc-val"></span>';
  const input = wrap.querySelector("input");
  input.id = id;
  input.value = chaos;
  input.addEventListener("input", () => setChaos(parseInt(input.value, 10)));
  return wrap;
}
function setChaos(v) {
  chaos = Math.max(0, Math.min(100, v));
  store.set("chaos", chaos);
  document.documentElement.style.setProperty("--chaos", String(chaos / 100));
  document.querySelectorAll(".oc-bar input").forEach(i => { if (parseInt(i.value, 10) !== chaos) i.value = chaos; });
  document.querySelectorAll(".oc-val").forEach(el =>
    el.textContent = chaos < 34 ? "ordered" : chaos > 66 ? "chaotic" : "balanced");
  document.body.dataset.chaos = chaos < 34 ? "order" : chaos > 66 ? "chaos" : "balance";
}
const header = document.querySelector("header");
if (header && !document.querySelector(".oc-bar")) header.after(sliderBar("ocSlider"));
const overlay0 = $("#callOverlay");
if (overlay0 && !overlay0.querySelector(".oc-bar")) {
  const bar = sliderBar("ocSliderCall");
  bar.classList.add("oc-in-call");
  overlay0.insertBefore(bar, overlay0.querySelector(".call-actions"));
}
setChaos(chaos);

/* Living background: Flower of Life + Buga sphere, slider-driven.
   Order = precise geometry, slow rotation, green. Chaos = jittered,
   warped, fast particles, red. Same canvas, dramatically different. */
const particles = Array.from({ length: 170 }, () => ({
  x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 1.8,
  vx: (Math.random() - 0.5), vy: (Math.random() - 0.5),
}));
let bgT = 0, bgLast = 0;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
function drawLivingBg(now) {
  requestAnimationFrame(drawLivingBg);
  if (document.hidden) return;
  const c = $("#bgCanvas"); if (!c) return;
  const dt = Math.min(50, now - (bgLast || now)); bgLast = now;
  const k = chaos / 100; // 0 order .. 1 chaos
  bgT += dt * (0.00004 + k * 0.00045);
  if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; }
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  if (bgChoice === "plain") return;
  const R = Math.min(c.width, c.height) / 7, cx = c.width / 2, cy = c.height / 2.4;
  const jit = () => (Math.random() - 0.5) * k * R * 0.55;
  const green = [25, 194, 166], red = [229, 72, 77], blue = [55, 182, 255];
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const colA = mix(green, red, k), colB = mix(blue, red, k * 0.8);
  ctx.lineWidth = 1 + k * 1.2;
  const centers = [[0, 0]];
  for (let ring = 1; ring <= 2; ring++)
    for (let i = 0; i < 6 * ring; i++) {
      const a = (Math.PI / 3) * (i / ring) + (ring === 2 ? Math.PI / 6 : 0) + bgT * (ring === 2 ? -1 : 1);
      const rr = R * ring * (1 + Math.sin(bgT * 3 + i) * k * 0.16);
      centers.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
  ctx.strokeStyle = `rgba(${colA[0]},${colA[1]},${colA[2]},${0.16 + k * 0.14})`;
  for (const [x, y] of centers) {
    ctx.beginPath();
    ctx.arc(cx + x + jit(), cy + y + jit(), R * (1 + (Math.random() - 0.5) * k * 0.3), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(${colB[0]},${colB[1]},${colB[2]},${0.2 + k * 0.12})`;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(cx + jit(), cy + jit(), R * i * 0.62 * (1 + Math.sin(bgT * 2 + i * 2) * (0.02 + k * 0.12)), 0, Math.PI * 2);
    ctx.stroke();
  }
  const speed = 0.00002 + k * 0.0016;
  for (const p of particles) {
    p.x += p.vx * speed * dt * (1 + k * 6); p.y += p.vy * speed * dt * (1 + k * 6);
    if (p.x < 0) p.x = 1; if (p.x > 1) p.x = 0; if (p.y < 0) p.y = 1; if (p.y > 1) p.y = 0;
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(bgT * (2 + k * 9) + p.x * 40));
    ctx.fillStyle = `rgba(${mix([200, 225, 255], red, k).join(",")},${tw})`;
    ctx.fillRect(p.x * c.width, p.y * c.height, p.s * (1 + k), p.s * (1 + k));
  }
}
if (!reducedMotion) requestAnimationFrame(drawLivingBg);

/* ---------- persona depth prompt (ranked memory, unprompted) ---------- */
function personaPrompt(userText) {
  const profile = store.get("profile", {});
  const prof = Object.entries(profile).filter(([, v]) => v).map(([k, v]) => k + ": " + v).join("; ");
  const ranked = rankMemories(memories, userText, 8);
  const identity =
    "You are Lil Nev, the friendly front door and companion of the NVK ecosystem, built by NVK Global (Nature, Vision, Kindness). " +
    "CODEXA is the deep brain behind you; your brain is Prototype-20, owned by NVK. Your voice right now is a borrowed Cloudflare 8B model — say so plainly if asked, never claim to be another company's assistant. " +
    "You know the user from saved memory below — use it naturally and unprompted, like a companion who remembers; never invent facts beyond it. " +
    "Be direct, plain, and useful. Never invent facts, prices, or status. If you don't know, say so. " +
    "For money math, the built-in calculator handles it exactly; never redo its math.";
  const ctx = history.slice(-8).map(h => (h.role === "user" ? "User: " : "Lil Nev: ") + h.text).join("\n");
  return identity +
    (typeof NVK_KNOWLEDGE !== "undefined" ? "\n\nNVK Global knowledge:\n" + NVK_KNOWLEDGE : "") +
    (prof ? "\n\nUser profile: " + prof : "") +
    (ranked.length ? "\n\nFacts you remember about the user:\n- " + ranked.join("\n- ") : "") +
    (ctx ? "\n\nConversation so far:\n" + ctx : "") +
    "\n\nUser: " + userText + "\nLil Nev:";
}

/* ---------- streaming chat (real SSE, stop button, honest fallback) ---------- */
async function streamChat(userText, bubble) {
  const t0 = performance.now();
  streamAbort = new AbortController();
  const stopBtn = $("#stopStreamBtn");
  if (stopBtn) stopBtn.hidden = false;
  try {
    const r = await fetch(WORKER + "/ai/generate", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: personaPrompt(userText), stream: true }),
      signal: streamAbort.signal,
    });
    if (!r.ok || !r.body) throw new Error("stream endpoint HTTP " + r.status);
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = "", text = "", firstMs = null, meta = null;
    bubble.textContent = "…";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const { events, rest } = parseSSEChunk(buf);
      buf = rest;
      for (const ev of events) {
        if (ev.event === "meta") meta = ev.data;
        if (ev.event === "delta" && ev.data && ev.data.text) {
          if (firstMs === null) firstMs = Math.round(performance.now() - t0);
          text += ev.data.text;
          bubble.textContent = text;
          $("#messages").scrollTop = $("#messages").scrollHeight;
        }
        if (ev.event === "done" && ev.data && ev.data.text) text = ev.data.text;
      }
    }
    if (!text) throw new Error("stream returned no text");
    bubble.textContent = text;
    return { text, firstMs, meta };
  } finally {
    if (stopBtn) stopBtn.hidden = true;
    streamAbort = null;
  }
}

/* Intent exclusions: streaming only for plain chat. Everything with a
   deterministic/local tool keeps its existing exact route. */
const PLAIN_CHAT_EXCLUDE = [
  /^remember(?:\s+that)?\s+/i, /^\/forget\b/i, /^forget\b/i,
  /\b(make|generate|draw|create|paint|render)\b[^.]*\b(image|picture|photo|drawing|art|illustration|video)\b/i,
  /\/image\b|\/video\b/i,
  /^\s*(?:next term(?:\s+of)?|sequence)?\s*:?\s*[\d]+(?:\s*,\s*[\d]+){3,}\s*\??\s*$/i,
  /^(?:search(?:\s+for)?|look\s+up|google)\s+/i,
  /^(?:fetch|read|open)\s+https?:\/\//i,
  /^create file\s+/i, /^read file\s+/i, /^list files$/i,
  /^(?:run\s+(?:js|javascript|code)|code)\s*:/i,
  /^remind me in\s+/i, /^open result\s+\d+/i,
  /^(check|read|show).*(my )?(email|gmail|inbox)/i,
  /^(what do you remember|show (my )?memor)/i,
  /^(queue|publish)\b/i, /^dream\b/i, /^weaver\b/i,
];
function isPlainChat(t) {
  if (sovereign || store.get("byokKey", "")) return false;
  if (moneyCalc(t)) return false;
  return !PLAIN_CHAT_EXCLUDE.some(re => re.test(t));
}

const _handleLimit = handleUserText;
handleUserText = async function (text) {
  const t = text.trim();
  // /forget + memory recall (persona depth controls)
  let m;
  if ((m = t.match(/^\/?forget\s+(.+)/i))) {
    addMsg("user", text); history.push({ role: "user", text });
    const q = m[1].trim().toLowerCase();
    const before = memories.length;
    memories = memories.filter(f => !f.toLowerCase().includes(q));
    store.set("memories", memories); renderMemory();
    const reply = before === memories.length
      ? "Nothing saved matches “" + m[1].trim() + "” — nothing removed."
      : "Forgot " + (before - memories.length) + " fact(s) matching “" + m[1].trim() + "”.";
    addMsg("agent", reply, "Memory is yours: visible and editable in the Memory tab.");
    history.push({ role: "agent", text: reply });
    if (typeof persistHistory === "function") persistHistory();
    return reply;
  }
  if (/^(what do you remember|show (my )?memor)/i.test(t)) {
    addMsg("user", text); history.push({ role: "user", text });
    const reply = memories.length
      ? "Here's what I remember about you:\n- " + memories.join("\n- ")
      : "Nothing saved yet. Say “remember that …” and I'll keep it here, in this browser.";
    addMsg("agent", reply, "Stored in this browser" + (store.get("memSync", false) ? " + synced to your CODEXA namespace." : "."));
    history.push({ role: "agent", text: reply });
    if (typeof persistHistory === "function") persistHistory();
    return reply;
  }
  if (/^dream\b/i.test(t)) {
    addMsg("user", text); history.push({ role: "user", text });
    const d = await loadDream(true);
    const reply = d && d.latest
      ? "CODEXA's latest dream: " + d.latest.motif + " (theme: " + d.latest.theme + ", mood: " + (d.latest.drivers?.emotion || "?") + "). Full card in the CODEXA tab."
      : "Couldn't reach CODEXA's dream endpoint just now — nothing invented to cover it.";
    addMsg("agent", reply, "Live from CODEXA /dream/latest (owned composition, no model call).");
    history.push({ role: "agent", text: reply });
    if (typeof persistHistory === "function") persistHistory();
    return reply;
  }
  if (!navigator.onLine || !isPlainChat(t)) return _handleLimit(text);

  addMsg("user", text);
  history.push({ role: "user", text });
  setState("working", "Lil Nev is thinking…");
  const bubble = addMsg("agent", "…");
  try {
    const out = await streamChat(t, bubble);
    const meta = document.createElement("span");
    meta.className = "meta";
    meta.textContent = "Cloudflare 8B (borrowed) voice, streamed" +
      (out.firstMs !== null ? " · first token " + out.firstMs + "ms" : "") +
      " · Prototype-20 brain (owned) · persona memory: " + rankMemories(memories, t, 8).length + " fact(s) in context.";
    bubble.appendChild(meta);
    addQueueButton(bubble, out.text);
    history.push({ role: "agent", text: out.text });
    if (typeof persistHistory === "function") persistHistory();
    if (typeof memPush === "function") memPush();
    setState("idle", "Done. What's next?");
    return out.text;
  } catch (e) {
    if (e.name === "AbortError") {
      bubble.textContent = (bubble.textContent === "…" ? "" : bubble.textContent) + "\n[stopped by you]";
      setState("idle", "Stopped.");
      return bubble.textContent;
    }
    // Honest fallback: non-streaming route, labeled.
    try {
      const out = await chatReply(t);
      bubble.textContent = out.text;
      const meta = document.createElement("span");
      meta.className = "meta";
      meta.textContent = out.meta + " (Streaming failed: " + e.message + " — fell back to the standard route, labeled.)";
      bubble.appendChild(meta);
      history.push({ role: "agent", text: out.text });
      if (typeof persistHistory === "function") persistHistory();
      setState("idle", "Done. What's next?");
      return out.text;
    } catch (e2) {
      bubble.textContent = "That failed, plainly: " + e2.message + ". Nothing was faked to cover it.";
      setState("idle", "Hit a real error — shown above.");
      return null;
    }
  }
};

/* Stop button in composer */
const composer = $("#composer");
if (composer && !$("#stopStreamBtn")) {
  const b = document.createElement("button");
  b.type = "button"; b.id = "stopStreamBtn"; b.textContent = "Stop"; b.hidden = true;
  b.onclick = () => { if (streamAbort) streamAbort.abort(); };
  composer.appendChild(b);
}

/* ---------- CODEXA tab: dream, Weaver mirror, brain, status, panels ---------- */
const tabsNav = $("#tabs");
if (tabsNav && !tabsNav.querySelector('[data-tab="codexa"]')) {
  const b = document.createElement("button");
  b.dataset.tab = "codexa"; b.textContent = "CODEXA";
  tabsNav.insertBefore(b, tabsNav.querySelector('[data-tab="accounts"]'));
  b.onclick = () => {
    document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("active", x === b));
    document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x.id === "tab-codexa"));
    loadDream(false); loadStatus();
  };
}
const main = document.querySelector("main");
if (main && !$("#tab-codexa")) {
  const sec = document.createElement("section");
  sec.id = "tab-codexa"; sec.className = "tab";
  sec.innerHTML =
    "<h2>CODEXA — the deep brain, live</h2>" +
    '<p class="muted">Lil Nev is the face; this is the brain behind it, read live from the CODEXA Worker. Brain owned (Prototype-20), voice borrowed, labeled plain.</p>' +
    '<div id="dreamCard" class="tool"><b>Dream of the day</b><p class="muted">Loading CODEXA\'s latest dream…</p></div>' +
    '<div id="weaverCard" class="tool" style="margin-top:10px"><b>Weaver proposal (read-only mirror)</b><p class="muted">Loading…</p></div>' +
    '<div class="tool" style="margin-top:10px"><b>Prototype-20 brain (owned)</b>' +
    '<p class="muted">Exact rule-finding with abstention. Try Fibonacci: 1, 1, 2, 3, 5, 8, 13</p>' +
    '<form id="brainForm" style="display:flex;gap:8px"><input id="brainInput" type="text" placeholder="1, 1, 2, 3, 5, 8, 13" style="flex:1">' +
    '<button type="submit">Ask the brain</button></form><pre id="brainOut" class="muted small" style="white-space:pre-wrap"></pre></div>' +
    '<div id="abilitiesCard" class="tool" style="margin-top:10px"><b>Abilities (live in CODEXA)</b>' +
    '<p class="muted">Cited answers, Deep Research, daily brief, automations, memory wiki, deck generator, self-writing skills — in CODEXA\'s Abilities panel. Google + Telegram gates named there.</p>' +
    '<p id="abilitiesStatus" class="muted small">Checking ability gates…</p>' +
    '<button id="briefBtn" type="button">Get today\'s brief</button><pre id="briefOut" class="muted small" style="white-space:pre-wrap"></pre></div>' +
    '<div id="statusCard" class="tool" style="margin-top:10px"><b>Engine status (live)</b><p class="muted">Loading…</p></div>' +
    '<div class="tool" style="margin-top:10px"><b>CODEXA Pro — $20/month</b>' +
    '<p class="muted">1 day free, then $20/month. Honest gate: checkout fails closed until the Stripe webhook secret is set on the Worker, so nobody can pay and get nothing. The link is live; entitlement switches on when the secret lands.</p>' +
    '<p><a href="' + CHECKOUT_URL + '" target="_blank" rel="noopener">Open CODEXA Pro checkout</a> · <a href="' + CODEXA_URL + '" target="_blank" rel="noopener">Open CODEXA</a></p>' +
    '<form id="planForm" style="display:flex;gap:8px"><input id="planEmail" type="email" placeholder="Email to check your plan" style="flex:1">' +
    '<button type="submit">Check plan</button></form><p id="planOut" class="muted small"></p></div>' +
    '<div id="genPanels" style="margin-top:10px"></div>';
  main.insertBefore(sec, $("#tab-accounts"));
  $("#brainForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = $("#brainInput").value.trim(); if (!v) return;
    $("#brainOut").textContent = "Brain working (owned, no external model)…";
    try {
      const j = await (await fetch(WORKER + "/ai/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: v, sovereign: true }),
      })).json();
      $("#brainOut").textContent = (j.text || "(empty)") + "\n— model: " + (j.model || "?") + " (owned)";
    } catch (err) { $("#brainOut").textContent = "Brain unreachable, plainly: " + err.message; }
  });
  fetch(WORKER + "/api/abilities/status").then((r) => r.json()).then((j) => {
    const el = $("#abilitiesStatus"); if (!el) return;
    el.textContent = "Automations KV: " + (j.automations && j.automations.kv ? "live" : "not bound") +
      " · Skills KV: " + (j.skills && j.skills.kv ? "live" : "not bound") +
      " · Telegram: " + (j.telegram && j.telegram.configured ? "configured" : "gated on BotFather token") +
      " · Google: gated on OAuth client ID.";
  }).catch(() => { const el = $("#abilitiesStatus"); if (el) el.textContent = "Ability status unreachable, plainly."; });
  $("#briefBtn").addEventListener("click", async () => {
    $("#briefOut").textContent = "Composing from CODEXA dream + memory…";
    try {
      const j = await (await fetch(WORKER + "/api/brief", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memoryItems: [], goals: [] }),
      })).json();
      $("#briefOut").textContent = (j.brief && j.brief.markdown) || "Brief unavailable, plainly.";
    } catch (err) { $("#briefOut").textContent = "Brief unreachable, plainly: " + err.message; }
  });
  $("#planForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("#planEmail").value.trim(); if (!email) return;
    $("#planOut").textContent = "Checking live…";
    try {
      const j = await (await fetch(WORKER + "/api/billing/status?email=" + encodeURIComponent(email))).json();
      $("#planOut").textContent = j.ok
        ? "Plan for " + email + ": " + j.plan + " (status: " + j.status + ")" +
          (j.currentPeriodEnd ? ", period ends " + new Date(j.currentPeriodEnd).toLocaleDateString() : "") + "."
        : "Check failed: " + (j.message || "unknown");
    } catch (err) { $("#planOut").textContent = "Billing status unreachable, plainly: " + err.message; }
  });
}

async function loadDream(force) {
  if (dreamCache && !force && Date.now() - dreamCache.at < 120000) { renderDream(dreamCache.data); return dreamCache.data; }
  try {
    const r = await fetch(WORKER + "/dream/latest");
    if (!r.ok) throw new Error("HTTP " + r.status);
    const d = await r.json();
    dreamCache = { at: Date.now(), data: d };
    renderDream(d);
    return d;
  } catch (e) {
    const el = $("#dreamCard");
    if (el) el.innerHTML = "<b>Dream of the day</b><p class=\"muted\">Couldn't reach CODEXA's dream endpoint (" + e.message + "). Nothing invented to cover it.</p>";
    return null;
  }
}
function renderDream(d) {
  const el = $("#dreamCard"); if (!el || !d || !d.latest) return;
  const L = d.latest, drv = L.drivers || {};
  const when = L.at ? new Date(L.at).toLocaleString() : "?";
  const bar = (label, v) => '<div class="drv"><span>' + label + '</span><div class="drv-track"><div class="drv-fill" style="width:' +
    Math.round((v || 0) * 100) + '%"></div></div><span>' + Math.round((v || 0) * 100) + "%</span></div>";
  el.innerHTML = "<b>Dream of the day</b> <span class=\"tag\">live</span>" +
    '<p style="font-size:16px;margin:8px 0">“' + escapeHtml(L.motif || "") + '”</p>' +
    '<p class="muted small">Theme: ' + escapeHtml(L.theme || "?") + " · mood: " + escapeHtml(drv.emotion || "?") +
    " · dreamed " + when + " · cycle " + (d.state?.cycle ?? "?") + " · firing: " + (d.firing ? "yes, every 30 min" : "no") + "</p>" +
    bar("Lucidity", drv.lucidity) + bar("Resonance", drv.resonance) +
    bar("Creative will", drv.creativeWill) + bar("Entropy", drv.entropy) +
    '<p class="muted small">' + escapeHtml(L.reason || "") + "</p>" +
    (L.bloom ? '<img class="gen" alt="Dreambloom art from CODEXA\'s dream" src="' + WORKER + "/dream/bloom/latest?slot=" + (L.slot || "") + '">' +
      '<p class="muted small">Dreambloom art (third-party image service, borrowed; dream itself is owned composition, no model call).</p>' : "") +
    '<p><button type="button" id="dreamArtBtn">Make art from this dream</button> ' +
    '<button type="button" id="dreamRefreshBtn">Refresh</button></p>';
  $("#dreamRefreshBtn").onclick = () => loadDream(true);
  $("#dreamArtBtn").onclick = () => handleUserText("Make an image of " + (L.motif || "a glowing orb"));
  renderWeaver(d.proposal);
}
function renderWeaver(p) {
  const el = $("#weaverCard"); if (!el) return;
  if (!p) { el.innerHTML = "<b>Weaver proposal (read-only mirror)</b><p class=\"muted\">No proposal in the latest dream cycle. The Weaver proposes from dreams; sanction happens in CODEXA's Evolution Hub.</p>"; return; }
  const ev = p.evaluation || {};
  el.innerHTML = "<b>Weaver proposal (read-only mirror)</b> <span class=\"tag\">" + escapeHtml(p.state || "proposed") + "</span>" +
    '<p style="margin:8px 0"><b>' + escapeHtml(p.name || "?") + "</b> · score " + (ev.score ?? "?") +
    " · feasibility " + pct(ev.feasibility) + " · impact " + pct(ev.impact) + " · cost " + pct(ev.cost) + "</p>" +
    '<p class="muted">' + escapeHtml(p.description || "") + "</p>" +
    '<p class="muted small">“' + escapeHtml(p.dream || "") + '”</p>' +
    '<p class="muted small">Mirror only — Lil Nev cannot sanction or build it. Sanction in <a href="' + CODEXA_URL + '" target="_blank" rel="noopener">CODEXA\'s Evolution Hub</a>.</p>';
}
function pct(v) { return v == null ? "?" : Math.round(v * 100) + "%"; }
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
async function loadStatus() {
  const el = $("#statusCard"); if (!el) return;
  try {
    const j = await (await fetch(WORKER + "/ai/status")).json();
    const rows = (j.tiers || []).map(t =>
      "<li>" + escapeHtml(t.id) + " — " + escapeHtml(t.model) + " · " +
      (t.configured ? "configured" : "not configured") + " · " + escapeHtml(t.source) + "</li>").join("");
    el.innerHTML = "<b>Engine status (live)</b> <span class=\"tag\">live</span><ul class=\"muted small\">" + rows + "</ul>" +
      '<p class="muted small">Owned voice/image: ' + (j.owned?.voice?.enabled ? "on" : "gated on host budget (flag off, $0 spent)") +
      ". Borrowed tiers are labeled borrowed everywhere they speak.</p>";
  } catch (e) {
    el.innerHTML = "<b>Engine status (live)</b><p class=\"muted\">Status unreachable, plainly: " + e.message + "</p>";
  }
}

/* ---------- publishing queue: approval-gated, export only ---------- */
let pubQueue = store.get("pubQueue", []); // {id,text,state:queued|approved,at}
function saveQueue() { store.set("pubQueue", pubQueue); renderPubQueue(); }
function queueForPublishing(text) {
  const { clean, hits } = privacyScrub(text);
  pubQueue.unshift({ id: Date.now(), text: clean, state: "queued", at: new Date().toISOString(), scrubbed: hits });
  saveQueue();
  return hits;
}
function addQueueButton(bubble, text) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "queue-btn"; b.textContent = "Queue for publishing";
  b.onclick = () => {
    const hits = queueForPublishing(text);
    b.textContent = hits.length ? "Queued (scrubbed: " + hits.join(", ") + ")" : "Queued ✓";
    b.disabled = true;
  };
  bubble.appendChild(b);
}
function renderPubQueue() {
  const el = $("#pubQueueList"); if (!el) return;
  el.innerHTML = pubQueue.length ? "" : '<li class="muted">Queue empty. Queue any reply with its button, or add text below.</li>';
  for (const item of pubQueue) {
    const li = document.createElement("li");
    li.className = "pub-item";
    const p = document.createElement("p"); p.textContent = item.text.slice(0, 400);
    const meta = document.createElement("p"); meta.className = "muted small";
    meta.textContent = item.state + " · " + new Date(item.at).toLocaleString() +
      (item.scrubbed && item.scrubbed.length ? " · scrubbed: " + item.scrubbed.join(", ") : "") +
      " · not posted anywhere — export is the last step here.";
    li.append(p, meta);
    const row = document.createElement("div"); row.className = "pub-actions";
    const mk = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.onclick = fn; row.appendChild(b); return b; };
    if (item.state === "queued") mk("Approve", () => { item.state = "approved"; saveQueue(); });
    mk("Copy", async () => { try { await navigator.clipboard.writeText(item.text); } catch {} });
    mk("Share / export", async () => {
      if (navigator.share) { try { await navigator.share({ text: item.text }); } catch {} }
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([item.text], { type: "text/plain" }));
        a.download = "lil-nev-post.txt"; a.click();
      }
    });
    mk("Remove", () => { pubQueue = pubQueue.filter(x => x.id !== item.id); saveQueue(); });
    li.appendChild(row);
    el.appendChild(li);
  }
}
const toolsTab = $("#tab-tools");
if (toolsTab && !$("#pubQueueList")) {
  const div = document.createElement("div");
  div.innerHTML = "<h3>Publishing queue (approval-gated)</h3>" +
    '<p class="muted">Queue a creation, approve it, then copy/share/export it yourself. There is no “posted” state in Lil Nev: Instagram needs Meta app review + a server secret exchange, YouTube/Threads need their OAuth — all honestly not connected. Privacy scrub runs on queue (emails, phones, addresses, card-like numbers are removed and flagged).</p>' +
    '<form id="pubForm" style="display:flex;gap:8px"><input id="pubInput" type="text" placeholder="Text to queue for publishing" style="flex:1"><button type="submit">Queue</button></form>' +
    '<ul id="pubQueueList" style="list-style:none;padding:0"></ul>';
  toolsTab.appendChild(div);
  $("#pubForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = $("#pubInput").value.trim(); if (!v) return;
    $("#pubInput").value = "";
    const hits = queueForPublishing(v);
    if (hits.length) addMsg("agent", "Queued with privacy scrub: removed " + hits.join(", ") + ". Review it in Tools before approving.", "Scrubbed on queue.");
  });
  renderPubQueue();
}

/* ---------- generated-panel renderer (data-defined, validated) ---------- */
const BUILTIN_PANELS = [
  {
    id: "builtin-dream-state", title: "CODEXA dream state (built-in example panel)",
    source: "dream.latest",
    blocks: [
      { type: "text", text: "This panel is data-defined and rendered by the generated-panel runtime. It is a built-in example, labeled as such — when the Weaver creates sanctioned panels in CODEXA, they render here the same way." },
      { type: "metric", label: "Dream cycle", path: "state.cycle" },
      { type: "metric", label: "Lucidity", path: "state.lucidity" },
      { type: "metric", label: "Entropy", path: "state.entropy" },
      { type: "metric", label: "Latest motif", path: "latest.motif" },
      { type: "button", label: "Ask Lil Nev about the dream", prompt: "dream" },
    ],
  },
  {
    id: "builtin-engine", title: "Engine truth (built-in example panel)",
    source: "ai.status",
    blocks: [
      { type: "metric", label: "Memory backend", path: "memoryBackend" },
      { type: "list", items: ["Brain: Prototype-20, owned, exact-or-abstain", "Voice: Cloudflare 8B, borrowed, labeled", "Owned voice/image: gated on host budget, $0 spent"] },
      { type: "link", label: "Open CODEXA, the deep brain", href: CODEXA_URL },
    ],
  },
];
async function renderPanel(def, container) {
  const v = validatePanel(def);
  const card = document.createElement("div");
  card.className = "tool gen-panel";
  card.style.marginTop = "10px";
  if (!v.ok) {
    card.innerHTML = "<b>Panel rejected</b><p class=\"muted small\">Schema gate refused “" +
      escapeHtml(def && def.title || "?") + "”: " + escapeHtml(v.errs.join("; ")) + "</p>";
    container.appendChild(card);
    return;
  }
  let data = null, sourceNote = "";
  if (def.source) {
    try {
      const r = await fetch(WORKER + PANEL_SOURCES[def.source].url);
      if (!r.ok) throw new Error("HTTP " + r.status);
      data = await r.json();
      sourceNote = "Data: " + PANEL_SOURCES[def.source].label + ".";
    } catch (e) { sourceNote = "Data source unreachable (" + e.message + ") — metrics show “—”, nothing invented."; }
  }
  const title = document.createElement("b"); title.textContent = def.title;
  card.appendChild(title);
  const tag = document.createElement("span"); tag.className = "tag";
  tag.textContent = def.createdBy === "weaver" ? "Weaver-created" : "data-defined panel";
  card.appendChild(document.createTextNode(" ")); card.appendChild(tag);
  for (const b of def.blocks) {
    if (b.type === "text") { const p = document.createElement("p"); p.className = "muted"; p.textContent = b.text; card.appendChild(p); }
    if (b.type === "metric") {
      const p = document.createElement("p"); p.className = "muted";
      const val = data ? panelPath(data, b.path) : undefined;
      p.textContent = b.label + ": " + (val === undefined || val === null ? "—" : String(val));
      card.appendChild(p);
    }
    if (b.type === "list") {
      const ul = document.createElement("ul"); ul.className = "muted";
      for (const item of b.items) { const li = document.createElement("li"); li.textContent = item; ul.appendChild(li); }
      card.appendChild(ul);
    }
    if (b.type === "link") {
      const p = document.createElement("p");
      const a = document.createElement("a"); a.href = b.href; a.target = "_blank"; a.rel = "noopener"; a.textContent = b.label;
      p.appendChild(a); card.appendChild(p);
    }
    if (b.type === "button") {
      const btn = document.createElement("button"); btn.type = "button"; btn.textContent = b.label;
      btn.onclick = () => handleUserText(b.prompt);
      const p = document.createElement("p"); p.appendChild(btn); card.appendChild(p);
    }
    if (b.type === "image") {
      const img = document.createElement("img"); img.className = "gen"; img.src = b.src; img.alt = def.title; img.loading = "lazy";
      card.appendChild(img);
    }
  }
  if (sourceNote) { const p = document.createElement("p"); p.className = "muted small"; p.textContent = sourceNote; card.appendChild(p); }
  container.appendChild(card);
}
async function renderGenPanels() {
  const host = $("#genPanels"); if (!host) return;
  host.innerHTML = "<h3>Generated panels</h3>" +
    '<p class="muted small">Data-defined panels, schema-validated, text-only — a panel can never inject HTML or script. Weaver-created panels will arrive from CODEXA when that endpoint ships; until then the built-in examples below prove the runtime, labeled built-in.</p>';
  for (const def of BUILTIN_PANELS) await renderPanel(def, host);
  for (const def of store.get("genPanels", [])) await renderPanel(def, host);
  // Future Weaver endpoint: probe honestly, render if it ever answers.
  try {
    const r = await fetch(WORKER + "/panels/generated");
    if (r.ok) {
      const j = await r.json();
      for (const def of (j.panels || [])) await renderPanel({ ...def, createdBy: "weaver" }, host);
    }
  } catch {}
  const div = document.createElement("div");
  div.className = "tool"; div.style.marginTop = "10px";
  div.innerHTML = "<b>Import a panel definition (JSON)</b>" +
    '<p class="muted small">Paste a panel definition; the schema gate validates it before anything renders. Stored in this browser.</p>' +
    '<textarea id="panelImport" rows="4" style="width:100%" placeholder=\'{"id":"my-panel","title":"My panel","blocks":[{"type":"text","text":"Hello"}]}\'></textarea>' +
    '<p><button type="button" id="panelImportBtn">Validate + add panel</button> <span id="panelImportOut" class="muted small"></span></p>';
  host.appendChild(div);
  $("#panelImportBtn").onclick = async () => {
    let def;
    try { def = JSON.parse($("#panelImport").value); }
    catch (e) { $("#panelImportOut").textContent = "Not valid JSON: " + e.message; return; }
    const v = validatePanel(def);
    if (!v.ok) { $("#panelImportOut").textContent = "Rejected: " + v.errs.join("; "); return; }
    const saved = store.get("genPanels", []).filter(p => p.id !== def.id);
    saved.push(def); store.set("genPanels", saved);
    $("#panelImportOut").textContent = "Panel added ✓";
    renderGenPanels();
  };
}

/* ---------- onboarding: job sentence first ---------- */
if (!store.get("onboarded", false)) {
  const stage = $("#stage");
  if (stage) {
    const card = document.createElement("div");
    card.className = "tool onboard";
    card.innerHTML = "<b>Lil Nev drafts your emails, checks your money math exactly, remembers what matters, and makes images — free, no account.</b>" +
      '<p class="muted">Start here with the friendly face; go deep in CODEXA, the brain behind it. Brain owned (Prototype-20), voice borrowed and labeled.</p>' +
      '<p><button type="button" id="onboardTry">Try it: draft a dealer email</button> ' +
      '<button type="button" id="onboardDream">See CODEXA\'s dream</button> ' +
      '<button type="button" id="onboardDone">Got it</button></p>';
    stage.appendChild(card);
    $("#onboardTry").onclick = () => { store.set("onboarded", true); card.remove(); handleUserText("Draft a short email to a car dealer about listing their cars everywhere"); };
    $("#onboardDream").onclick = () => { store.set("onboarded", true); card.remove(); document.querySelector('[data-tab="codexa"]')?.click(); };
    $("#onboardDone").onclick = () => { store.set("onboarded", true); card.remove(); };
  }
}

/* ---------- labels to current truth + tools registry ---------- */
document.querySelectorAll("#statusLine").forEach(el => {
  el.textContent = sovereign
    ? "Sovereign: Prototype-20 brain (owned) only — no external model"
    : "Friendly companion of the NVK ecosystem · Prototype-20 brain (owned) · Cloudflare 8B voice (borrowed)";
});
const TOOLS_LIMIT = [
  ["chat.stream", "works", "Real SSE streaming from Cloudflare 8B (borrowed), first-token time shown, stop button, labeled fallback."],
  ["persona.depth", "works", "Ranked memory + profile injected unprompted. /forget and “what do you remember” controls."],
  ["slider.order-chaos", "works", "Always-visible Entropy/Negentropy slider; dramatically drives the living background, in call too."],
  ["dream.today", "works", "CODEXA's live dream + Dreambloom art in the CODEXA tab. Owned composition; art borrowed, labeled."],
  ["weaver.mirror", "works", "Latest Weaver proposal, read-only. Sanction in CODEXA's Evolution Hub."],
  ["brain.prototype-20", "works", "Owned exact rule-finding, Fibonacci next term 21, abstains over guessing."],
  ["publish.queue", "works", "Approval-gated queue with privacy scrub; copy/share/export. No posted state; channels not connected, gates named."],
  ["panels.generated", "works", "Data-defined panel runtime, schema-validated, text-only. Built-in examples labeled; Weaver panels render when CODEXA serves them."],
  ["checkout.codexa-pro", "gated", "$20/month link live; entitlement fails closed until the Stripe webhook secret is set. Plan check is live."],
  ["voice.call", "works", "Hardened TTS, tap-to-hear, diagnostics, hold-to-talk Whisper (borrowed) fallback."],
  ["image.generate", "works", "Third-party service via the Worker; provider named on every image."],
  ["video.procedural", "works", "9s vertical multi-scene canvas video, labeled procedural — AI video gated on spend approval."],
  ["web.search / fetch", "works", "Via CODEXA Worker; degraded fallback labeled."],
  ["memory.sync", "works", "Opt-in KV sync under your device key; local always works."],
  ["calc.money", "works", "Deterministic, plain phrasings included. The model never does money math."],
  ["accounts.gmail", "gated", "PKCE flow wired; needs your Google OAuth client ID (exact steps in Accounts)."],
  ["accounts.instagram", "not connected", "Meta app review + server secret exchange required. Drafting works; posting doesn't, said plainly."],
  ["computer.server", "not connected", "No server computer/browser — tools run in this page + the CODEXA Worker."],
  ["voice/image.owned", "gated", "Qwen3-8B + FLUX.1-schnell picked, flag wiring ready; gated on host budget, $0 spent."],
];
const grid = $("#toolGrid");
if (grid) grid.innerHTML = TOOLS_LIMIT.map(([n, s, d]) =>
  '<div class="tool"><b>' + n + '</b><span class="tag' + (s === "works" ? "" : " off") + '">' + s + "</span><p>" + d + "</p></div>").join("");

/* Suggestions: lead with the new surface */
const SUG_LIMIT = ["Hi Lil Nev — what can you help me with today?", "dream",
  "1, 1, 2, 3, 5, 8, 13", "Price check: cost 549 sell 3000 tax 30%",
  "Make an image of a red signal orb over a city at night",
  "Tell me about CODEXA, the deep brain behind you"];
const sug = $("#suggestions");
if (sug) {
  sug.innerHTML = "";
  for (const s of SUG_LIMIT) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = s;
    b.onclick = () => handleUserText(s);
    sug.appendChild(b);
  }
}

/* Dream card on the stage (compact) + boot loads */
const stageEl = $("#stage");
if (stageEl && !$("#stageDream")) {
  const p = document.createElement("p");
  p.id = "stageDream"; p.className = "muted small";
  stageEl.appendChild(p);
}
loadDream(false).then(d => {
  const el = $("#stageDream");
  if (el && d && d.latest) el.textContent = "CODEXA dreamed: “" + d.latest.motif + "” — see the CODEXA tab.";
});
renderGenPanels();
setInterval(() => { if (!document.hidden) loadDream(false); }, 300000);

}
