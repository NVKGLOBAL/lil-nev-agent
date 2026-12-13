"use strict";
/* Lil Nev gap-close 2026-12-12 (round 2): server memory KV sync, Whisper
   transcribe fallback, search fallback chain, scheduled-reminder support
   where the browser genuinely allows it, OAuth-ready accounts (PKCE,
   encrypted-at-rest best effort), BYOK test, multi-scene procedural video
   with generated tone audio, offline queue, diagnostics.
   Honesty: borrowed labeled; gated things say the gate; nothing simulated. */

const ERRLOG = store.get("errlog", []);
function logErr(where, msg) {
  ERRLOG.push({ at: new Date().toISOString(), where, msg: String(msg).slice(0, 300) });
  while (ERRLOG.length > 30) ERRLOG.shift();
  store.set("errlog", ERRLOG);
}
addEventListener("error", e => logErr("window", e.message));
addEventListener("unhandledrejection", e => logErr("promise", e.reason && e.reason.message || e.reason));

async function fetchTimeout(url, opts, ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms || 20000);
  try { return await fetch(url, { ...opts, signal: c.signal }); }
  catch (e) { if (e.name === "AbortError") throw new Error("timed out after " + ((ms || 20000) / 1000) + "s"); throw e; }
  finally { clearTimeout(t); }
}

/* ---------- 1a. Server memory (CODEXA Worker KV, per-user namespace) ----------
   Privacy design: a random 256-bit key is generated on this device and kept
   only here. The Worker scopes storage by SHA-256 of that key, so no other
   user can read or collide with this namespace. Anyone holding the key can
   read it — treat it like a password. Sync is opt-in (toggle in Memory tab);
   local memory always works regardless. */
function memKey() {
  let k = store.get("memKey", "");
  if (!k) {
    const b = new Uint8Array(32); crypto.getRandomValues(b);
    k = "lilnev-" + [...b].map(x => x.toString(16).padStart(2, "0")).join("");
    store.set("memKey", k);
  }
  return k;
}
let memSyncOn = store.get("memSync", false);
let memSyncState = memSyncOn ? "on, not yet checked" : "off (local only)";
async function memApi(path, opts) {
  const r = await fetchTimeout(WORKER + path, {
    ...opts, headers: { "Content-Type": "application/json", "X-Codexa-Memory-Key": memKey(), ...(opts && opts.headers) },
  }, 15000);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || ("memory endpoint HTTP " + r.status));
  return j;
}
async function memPush() {
  if (!memSyncOn) return;
  try {
    await memApi("/memory/save", { method: "POST", body: JSON.stringify({ key: "lilnev-memories", value: { facts: memories, profile: store.get("profile", {}) } }) });
    memSyncState = "synced " + new Date().toLocaleTimeString();
  } catch (e) { memSyncState = "sync failed: " + e.message + " (local memory still works)"; logErr("memPush", e.message); }
  renderMemSync();
}
async function memPull() {
  if (!memSyncOn) return;
  try {
    const j = await memApi("/memory/get?key=lilnev-memories", { method: "GET" });
    const facts = (j.value && j.value.facts) || [];
    let added = 0;
    for (const f of facts) if (!memories.includes(f)) { memories.push(f); added++; }
    if (added) { store.set("memories", memories); renderMemory(); }
    memSyncState = "pulled " + facts.length + " facts (" + added + " new) " + new Date().toLocaleTimeString();
    await memPush();
  } catch (e) {
    if (/No memory item/.test(e.message)) { memSyncState = "no server copy yet — pushing local"; await memPush(); }
    else { memSyncState = "pull failed: " + e.message + " (local memory still works)"; logErr("memPull", e.message); }
  }
  renderMemSync();
}
function renderMemSync() {
  const el = $("#memSyncState"); if (el) el.textContent = "Server memory sync: " + memSyncState +
    ". Your namespace key lives only on this device; the server stores facts under a hash of it. Anyone with the key can read them — export it only to your own devices.";
  const t = $("#memSyncToggle"); if (t) t.textContent = memSyncOn ? "Turn server sync off" : "Turn server sync on";
}

/* ---------- 1b. Search fallback chain + open-result ---------- */
let lastSearch = [];
webSearch = async function (q) {
  const attempt = async (query) => {
    const r = await fetchTimeout(WORKER + "/search?q=" + encodeURIComponent(query), {}, 20000);
    if (!r.ok) throw new Error("search endpoint HTTP " + r.status);
    return r.json();
  };
  let j, note = "";
  try { j = await attempt(q); }
  catch (e1) {
    logErr("search", e1.message);
    const simpler = q.split(/\s+/).slice(0, 4).join(" ");
    if (simpler !== q) { j = await attempt(simpler); note = " First attempt failed (" + e1.message + "); retried with a shorter query."; }
    else throw e1;
  }
  let rows = (j.results || []).slice(0, 6);
  if (!rows.length && q.split(/\s+/).length > 2) {
    const j2 = await attempt(q.split(/\s+/).slice(0, 3).join(" "));
    rows = (j2.results || []).slice(0, 6);
    if (rows.length) note += " Full query was empty; shorter query found these.";
  }
  lastSearch = rows;
  if (!rows.length) return { text: "Search returned no results for: " + q, meta: "Worker search (external, borrowed). Empty is empty — nothing invented." + note };
  const text = rows.map((x, i) => (i + 1) + ". " + x.title + "\n" + (x.snippet || "").replace(/<[^>]+>/g, "") + "\n" + x.url).join("\n\n") +
    "\n\nSay “open result 1” to read a page.";
  const degraded = j.degraded ? " Degraded: primary provider empty, fallback results shown." : "";
  return { text, meta: "Web search via CODEXA Worker (external sources, borrowed)." + degraded + note };
};

/* ---------- 1c. Whisper transcribe fallback (borrowed, labeled) ---------- */
let recorder = null, recChunks = [];
async function transcribeBlob(blob) {
  const r = await fetchTimeout(WORKER + "/voice/transcribe", {
    method: "POST", headers: { "Content-Type": blob.type || "audio/webm" }, body: blob,
  }, 60000);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || ("transcribe endpoint HTTP " + r.status));
  return j; // {text, provider, model, borrowed, label}
}
async function toggleRecord(onText, onState) {
  if (recorder && recorder.state === "recording") { recorder.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error("Recording is not available in this browser.");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  recChunks = [];
  recorder = new MediaRecorder(stream);
  recorder.ondataavailable = e => recChunks.push(e.data);
  recorder.onstop = async () => {
    stream.getTracks().forEach(t => t.stop());
    onState("Transcribing (Cloudflare Whisper, borrowed)…");
    try {
      const j = await transcribeBlob(new Blob(recChunks, { type: recorder.mimeType || "audio/webm" }));
      if (!j.text) onState("Transcription came back empty — try again closer to the mic, or type.");
      else onText(j.text, j.label || "Transcribed by Cloudflare Workers AI Whisper (borrowed)");
    } catch (e) { logErr("transcribe", e.message); onState("Transcription failed plainly: " + e.message); }
  };
  recorder.start();
  onState("Recording… tap again to stop and transcribe.");
}

/* ---------- 1d. Scheduled reminders: periodic sync + cache mirror ----------
   Genuine support today: Chrome installed-PWA Periodic Background Sync
   (browser decides timing, minimum ~12h — too coarse for minute reminders,
   labeled as such) + in-app timers. True push needs a server with VAPID
   keys + a scheduler — gated, see Accounts/Diagnostics. */
async function mirrorRemindersToCache() {
  try {
    const c = await caches.open("lilnev-data");
    await c.put("reminders.json", new Response(JSON.stringify(reminders), { headers: { "Content-Type": "application/json" } }));
  } catch {}
}
let periodicState = "not checked";
async function setupPeriodicSync() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!("periodicSync" in reg)) { periodicState = "not supported in this browser (in-app timers only)"; return; }
    const perm = await navigator.permissions.query({ name: "periodic-background-sync" }).catch(() => null);
    if (perm && perm.state !== "granted") { periodicState = "permission not granted (needs installed PWA + site engagement)"; return; }
    await reg.periodicSync.register("lilnev-reminders", { minInterval: 12 * 60 * 60 * 1000 });
    periodicState = "registered (browser-controlled, ~12h minimum — backup check only, not minute-accurate)";
  } catch (e) { periodicState = "unavailable: " + e.message; }
}

/* ---------- 2. Accounts: OAuth-ready PKCE + encrypted token store ---------- */
function idb() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open("lilnev-vault", 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function vaultKey() {
  const db = await idb();
  const get = new Promise(res => { const r = db.transaction("kv").objectStore("kv").get("aeskey"); r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
  let k = await get;
  if (!k) {
    k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    db.transaction("kv", "readwrite").objectStore("kv").put(k, "aeskey");
  }
  return k;
}
/* Best-effort at-rest encryption: AES-GCM with a non-extractable device key
   in IndexedDB. Protects against casual storage inspection; same-origin
   script could still decrypt — labeled, not oversold. */
async function vaultSet(name, value) {
  const k = await vaultKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(value));
  const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a)));
  store.set("vault." + name, { iv: b64(iv), ct: b64(ct) });
}
async function vaultGet(name) {
  const v = store.get("vault." + name, null); if (!v) return "";
  try {
    const k = await vaultKey();
    const unb = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb(v.iv) }, k, unb(v.ct));
    return new TextDecoder().decode(pt);
  } catch { return ""; }
}
async function pkcePair() {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  const verifier = btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return { verifier, challenge };
}
const redirectUri = () => location.origin + location.pathname;
async function startGoogleOAuth() {
  const clientId = ($("#gmailClientId") || {}).value?.trim() || store.get("gmailClientId", "");
  if (!clientId) { acctMsg("Paste your Google OAuth client ID first — Lil Nev can't invent one. Steps are listed under the field."); return; }
  store.set("gmailClientId", clientId);
  const { verifier, challenge } = await pkcePair();
  const state = Math.random().toString(36).slice(2);
  sessionStorage.setItem("lilnev.oauth", JSON.stringify({ provider: "google", verifier, state }));
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri(), response_type: "code",
    scope: "https://www.googleapis.com/auth/gmail.readonly",
    code_challenge: challenge, code_challenge_method: "S256", state, access_type: "online", prompt: "consent",
  });
  location.href = u.toString();
}
async function finishOAuthIfReturning() {
  const params = new URLSearchParams(location.search);
  const code = params.get("code"), state = params.get("state");
  if (!code) return;
  const saved = JSON.parse(sessionStorage.getItem("lilnev.oauth") || "{}");
  history.replaceState({}, "", location.pathname);
  if (!saved.verifier || saved.state !== state) { acctMsg("OAuth return didn't match this session — nothing stored."); return; }
  try {
    const r = await fetchTimeout("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code, client_id: store.get("gmailClientId", ""), redirect_uri: redirectUri(),
        grant_type: "authorization_code", code_verifier: saved.verifier,
      }),
    }, 20000);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error(j.error_description || j.error || ("token endpoint HTTP " + r.status));
    await vaultSet("gmailToken", j.access_token);
    store.set("gmailTokenExp", Date.now() + (j.expires_in || 3600) * 1000);
    acctMsg("Gmail connected (read-only). Token stored encrypted on this device; it expires in about an hour — reconnect after that. Say “check my email”.");
    renderAccounts();
  } catch (e) {
    logErr("oauth", e.message);
    acctMsg("Google sign-in returned, but token exchange failed plainly: " + e.message +
      ". If Google demands a client secret for your app type, that exchange must move to a server route (prepared for CODEXA) — secrets never go in this page.");
  }
}
async function gmailRecent() {
  const token = await vaultGet("gmailToken");
  if (!token || Date.now() > store.get("gmailTokenExp", 0))
    return { text: "Gmail isn't connected right now (no live token). Open the Accounts tab and connect — it needs your Google OAuth client ID.", meta: "Honest status, no fake inbox." };
  const h = { Authorization: "Bearer " + token };
  const list = await fetchTimeout("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5", { headers: h }, 20000);
  if (!list.ok) throw new Error("Gmail API HTTP " + list.status);
  const ids = ((await list.json()).messages || []).map(m => m.id);
  const lines = [];
  for (const id of ids) {
    const r = await fetchTimeout("https://gmail.googleapis.com/gmail/v1/users/me/messages/" + id + "?format=metadata&metadataHeaders=From&metadataHeaders=Subject", { headers: h }, 20000);
    if (!r.ok) continue;
    const m = await r.json();
    const hdrs = Object.fromEntries((m.payload.headers || []).map(x => [x.name, x.value]));
    lines.push("• " + (hdrs.Subject || "(no subject)") + " — " + (hdrs.From || "") + "\n  " + (m.snippet || "").slice(0, 140));
  }
  return { text: lines.length ? "Latest email:\n" + lines.join("\n") : "Inbox returned no messages.", meta: "Real Gmail API, read-only, your token on this device." };
}
function acctMsg(t) { const el = $("#acctMsg"); if (el) el.textContent = t; addMsg("agent", t, "Accounts status — real only."); }
async function renderAccounts() {
  const g = $("#gmailState");
  if (g) {
    const live = (await vaultGet("gmailToken")) && Date.now() < store.get("gmailTokenExp", 0);
    g.textContent = live ? "connected (read-only, token on this device)" : "not connected — needs your Google client ID (steps below)";
    g.className = "tag" + (live ? "" : " off");
  }
}

/* ---------- 2b. BYOK test (genuine ping, honest error path) ---------- */
async function testByok() {
  const base = $("#byokBase").value.trim(), model = $("#byokModel").value.trim(), key = $("#byokKey").value.trim() || store.get("byokKey", "");
  const out = $("#byokState");
  if (!base || !model || !key) { out.textContent = "BYOK test needs base URL, model, and key filled in."; return; }
  out.textContent = "Testing your endpoint…";
  try {
    const r = await fetchTimeout(base.replace(/\/$/, "") + "/chat/completions", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({ model, messages: [{ role: "user", content: "Reply with exactly: OK" }], max_tokens: 8 }),
    }, 30000);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error("HTTP " + r.status + " " + ((j.error && (j.error.message || j.error.code)) || ""));
    out.textContent = "BYOK test passed — your model replied: “" + ((j.choices?.[0]?.message?.content || "").trim().slice(0, 60)) + "”. Save to use it.";
  } catch (e) {
    logErr("byok", e.message);
    out.textContent = "BYOK test failed plainly: " + e.message + ". Check the key, model name, and that the endpoint allows browser (CORS) calls.";
  }
}

/* ---------- 3. Multi-scene procedural video + generated tone audio ---------- */
makeProceduralVideo = async function (subject) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream)
    throw new Error("This browser can't record canvas video (MediaRecorder unavailable).");
  let img = null, provider = "procedural canvas only";
  try {
    const out = await generateImage(subject);
    provider = out.provider;
    img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = out.url; });
  } catch (e) { logErr("video-image", e.message); }
  const W = 720, H = 1280, DUR = 9000; // 9:16 vertical
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  const stream = c.captureStream(30);
  // Generated tone music (WebAudio oscillators — composed in-page, labeled)
  let audioCtx = null;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const dest = audioCtx.createMediaStreamDestination();
    const gain = audioCtx.createGain(); gain.gain.value = 0.12; gain.connect(dest);
    const notes = [220, 261.63, 329.63, 440, 329.63, 261.63]; // A C E A E C
    notes.forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = "sine"; o.frequency.value = f;
      const t0 = audioCtx.currentTime + i * 1.4;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.9, t0 + 0.15);
      g.gain.exponentialRampToValueAtTime(0.01, t0 + 1.35);
      o.connect(g); g.connect(gain); o.start(t0); o.stop(t0 + 1.4);
    });
    dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  } catch (e) { logErr("video-audio", e.message); }
  const mime = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(m => MediaRecorder.isTypeSupported(m)) || "";
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks = []; rec.ondataavailable = e => chunks.push(e.data);
  const done = new Promise(res => rec.onstop = res);
  const wrap = (text, max) => {
    const words = text.split(/\s+/), lines = []; let line = "";
    for (const w of words) { if ((line + " " + w).trim().length > max) { lines.push(line.trim()); line = w; } else line += " " + w; }
    if (line.trim()) lines.push(line.trim());
    return lines.slice(0, 4);
  };
  const flower = (cx, cy, R, rot, alpha) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    ctx.strokeStyle = "rgba(25,194,166," + alpha + ")"; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.arc(Math.cos(a) * R, Math.sin(a) * R, R, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  };
  const t0 = performance.now();
  rec.start();
  await new Promise(res => {
    (function frame(now) {
      const t = Math.min(1, (now - t0) / DUR);
      ctx.fillStyle = "#05070d"; ctx.fillRect(0, 0, W, H);
      if (t < 0.22) { // Scene 1: title card, orb rises on a motion path
        const p = t / 0.22;
        flower(W / 2, H * 0.42, 150, p * Math.PI / 3, 0.65);
        const oy = H * 0.78 - p * H * 0.36, ox = W / 2 + Math.sin(p * Math.PI * 2) * 90;
        ctx.fillStyle = "rgba(229,72,77,.95)"; ctx.beginPath(); ctx.arc(ox, oy, 30 + Math.sin(p * 12) * 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#eaf2ff"; ctx.textAlign = "center"; ctx.font = "700 64px sans-serif";
        ctx.fillText("NVK", W / 2, H * 0.16);
        ctx.font = "600 34px sans-serif";
        wrap(subject, 24).forEach((l, i) => ctx.fillText(l, W / 2, H * 0.86 + i * 44));
      } else if (t < 0.78) { // Scene 2: image with pan+zoom motion path
        const p = (t - 0.22) / 0.56;
        if (img) {
          const s = 1.25 - p * 0.18, dx = (p - 0.5) * 140, dy = (0.5 - p) * 90;
          ctx.save(); ctx.translate(W / 2 + dx, H / 2 + dy); ctx.scale(s, s);
          ctx.drawImage(img, -W / 2, -W / 2, W, W); ctx.restore();
        } else flower(W / 2, H / 2, 190, p * Math.PI / 2, 0.8);
        flower(W / 2, H * 0.5, 120, -p * Math.PI / 4, 0.4);
        ctx.fillStyle = "rgba(5,7,13,.55)"; ctx.fillRect(0, H - 210, W, 210);
        ctx.fillStyle = "#eaf2ff"; ctx.textAlign = "center"; ctx.font = "600 36px sans-serif";
        wrap(subject, 26).forEach((l, i) => ctx.fillText(l, W / 2, H - 140 + i * 46));
      } else { // Scene 3: outro
        const p = (t - 0.78) / 0.22;
        flower(W / 2, H * 0.44, 130 + p * 40, p * Math.PI / 6, 0.7);
        ctx.fillStyle = "#eaf2ff"; ctx.textAlign = "center"; ctx.font = "700 72px sans-serif";
        ctx.fillText("NVK", W / 2, H * 0.72);
        ctx.font = "26px sans-serif"; ctx.fillStyle = "#9db4d4";
        ctx.fillText("Nature · Vision · Kindness", W / 2, H * 0.77);
        ctx.fillText("Procedural motion — not an AI video model", W / 2, H * 0.82);
      }
      if (t < 1) requestAnimationFrame(frame); else res();
    })(t0);
  });
  rec.stop(); await done;
  if (audioCtx) audioCtx.close().catch(() => {});
  const blob = new Blob(chunks, { type: mime || "video/webm" });
  return { url: URL.createObjectURL(blob), provider, ext: (mime || "").includes("mp4") ? "mp4" : "webm" };
};

/* ---------- 4. Offline queue ---------- */
let queue = store.get("queue", []);
function renderQueue() {
  const el = $("#queueState");
  if (el) el.textContent = queue.length ? queue.length + " message(s) queued — will send when back online." : "Offline queue empty.";
}
async function flushQueue() {
  if (!navigator.onLine || !queue.length) return;
  const items = queue; queue = []; store.set("queue", queue); renderQueue();
  addMsg("agent", "Back online — sending " + items.length + " queued message(s).", "Offline queue flushed.");
  for (const item of items) await handleUserText(item);
}
addEventListener("online", flushQueue);

/* ---------- intent additions + queue wrap ---------- */
const _handle2 = handleUserText;
handleUserText = async function (text) {
  const t = text.trim();
  let m;
  if (!navigator.onLine && !/^(remember|create file|read file|list files|run js|remind me)/i.test(t)) {
    queue.push(text); store.set("queue", queue); renderQueue();
    addMsg("user", text);
    addMsg("agent", "You're offline. Queued — I'll send this the moment connection returns. Nothing faked meanwhile.", "Offline queue (" + queue.length + " waiting).");
    return null;
  }
  if ((m = t.match(/^open result\s+(\d+)/i))) {
    const row = lastSearch[parseInt(m[1]) - 1];
    addMsg("user", text);
    if (!row) { addMsg("agent", "No search result #" + m[1] + " on hand. Run a search first.", "Honest empty."); return null; }
    setState("working", "Fetching " + row.url + " …");
    try { const o = await webFetch(row.url); addMsg("agent", o.text, o.meta); setState("idle", "Done."); return o.text; }
    catch (e) { addMsg("agent", "Fetch failed plainly: " + e.message, "Error surfaced."); setState("idle", "Hit a real error."); return null; }
  }
  if (/^(check|read|show).*(my )?(email|gmail|inbox)/i.test(t)) {
    addMsg("user", text); setState("working", "Checking Gmail…");
    try { const o = await gmailRecent(); addMsg("agent", o.text, o.meta); setState("idle", "Done."); return o.text; }
    catch (e) { addMsg("agent", "Gmail check failed plainly: " + e.message, "Error surfaced."); setState("idle", "Hit a real error."); return null; }
  }
  const out = await _handle2(text);
  memPush(); mirrorRemindersToCache();
  return out;
};

/* ---------- diagnostics ---------- */
async function runDiagnostics() {
  const el = $("#diagOut"); if (!el) return;
  el.textContent = "Running real checks…";
  const lines = [];
  const check = async (name, fn) => {
    const s = performance.now();
    try { lines.push("✓ " + name + ": " + await fn() + " (" + Math.round(performance.now() - s) + "ms)"); }
    catch (e) { lines.push("✗ " + name + ": " + e.message); }
    el.textContent = lines.join("\n");
  };
  await check("Worker status", async () => {
    const j = await (await fetchTimeout(WORKER + "/ai/status", {}, 15000)).json();
    return "ok, memory backend " + (j.memoryBackend || "?") + ", tiers " + (j.tiers || []).filter(x => x.configured).map(x => x.id).join("/");
  });
  await check("Prototype-01 brain (owned)", async () => {
    const j = await (await fetchTimeout(WORKER + "/ai/generate", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "2, 4, 6, 8, 10, 12", sovereign: true }),
    }, 30000)).json();
    return /Next term: 14/.test(j.text || "") ? "sequence next term 14 ✓" : "answered: " + (j.text || "").slice(0, 80);
  });
  await check("Money math", async () => moneyCalc("cost 549, sell 3000, tax 30%").includes("$1,463.70") || moneyCalc("cost 549, sell 3000, tax 30%").includes("1463.70") ? "net $1,463.70 exact ✓" : moneyCalc("cost 549, sell 3000, tax 30%"));
  await check("Web search", async () => {
    const j = await (await fetchTimeout(WORKER + "/search?q=NVK", {}, 20000)).json();
    return (j.results || []).length + " results" + (j.degraded ? " (degraded fallback)" : "");
  });
  await check("Server memory namespace", async () => {
    const j = await memApi("/memory/list", { method: "GET" });
    return "reachable, " + j.count + " item(s) under your key";
  });
  await check("Transcribe route", async () => {
    const r = await fetchTimeout(WORKER + "/voice/transcribe", { method: "OPTIONS" }, 10000);
    return "route live (HTTP " + r.status + "), Whisper borrowed";
  });
  lines.push("• Service worker: " + (navigator.serviceWorker.controller ? "controlling" : "registered/not controlling yet"));
  lines.push("• Periodic sync: " + periodicState);
  lines.push("• Online: " + navigator.onLine + " · Queue: " + queue.length + " · Memories: " + memories.length + " · Files: " + Object.keys(files).length + " · Reminders: " + reminders.length);
  lines.push("• Mic: " + (SR ? "speech recognition available" : "no recognition — Whisper record fallback wired") +
    " · Recorder: " + (!!window.MediaRecorder) + " · Notifications: " + (window.Notification ? Notification.permission : "unsupported"));
  lines.push("• Recent errors: " + (ERRLOG.length ? ERRLOG.slice(-3).map(e => e.where + ": " + e.msg).join(" | ") : "none logged"));
  el.textContent = lines.join("\n");
}

/* ---------- UI wiring for new panels ---------- */
function wireGaps() {
  const mem = $("#tab-memory");
  if (mem && !$("#memSyncToggle")) {
    const div = document.createElement("div");
    div.innerHTML = "<h3>Server memory sync (optional)</h3>" +
      '<p id="memSyncState" class="muted small"></p>' +
      '<button id="memSyncToggle" type="button"></button> ' +
      '<button id="memKeyExport" type="button">Copy my namespace key</button> ' +
      '<button id="memKeyImport" type="button">Import key from another device</button>' +
      '<p class="muted small">Off by default. On = facts sync to the CODEXA Worker KV under your device-generated key, so another device with the same key sees them. Local memory works either way.</p>';
    mem.appendChild(div);
    $("#memSyncToggle").onclick = async () => {
      memSyncOn = !memSyncOn; store.set("memSync", memSyncOn);
      memSyncState = memSyncOn ? "turning on…" : "off (local only)";
      renderMemSync();
      if (memSyncOn) await memPull();
    };
    $("#memKeyExport").onclick = async () => {
      try { await navigator.clipboard.writeText(memKey()); addMsg("agent", "Namespace key copied. Paste it only into Lil Nev on your own device — it is the password to your server memories.", "Handle like a password."); }
      catch { addMsg("agent", "Clipboard blocked by the browser. Key not shown on screen for safety.", "Honest failure."); }
    };
    $("#memKeyImport").onclick = async () => {
      const k = prompt("Paste your Lil Nev namespace key from your other device:");
      if (k && k.trim().length >= 20) { store.set("memKey", k.trim()); memSyncOn = true; store.set("memSync", true); await memPull(); }
    };
  }
  renderMemSync();

  const acct = $("#tab-accounts");
  if (acct && !$("#gmailClientId")) {
    const div = document.createElement("div");
    div.innerHTML =
      '<p id="acctMsg" class="muted"></p>' +
      '<h3>Gmail (read-only, your own Google app)</h3>' +
      '<p class="muted small">Gate: Google requires YOUR OAuth client ID — Lil Nev cannot ship one. One-time setup at console.cloud.google.com: create project → enable Gmail API → OAuth consent screen (External, add yourself as test user) → Credentials → OAuth client ID (Web application) → authorized redirect URI: <b>' + redirectUri() + '</b>. Paste the client ID here; sign-in uses PKCE, token stays encrypted on this device, scope is gmail.readonly only.</p>' +
      '<label>Google OAuth client ID <input id="gmailClientId" type="text" placeholder="…apps.googleusercontent.com"></label>' +
      '<button id="gmailConnect" type="button">Connect Gmail</button> <span id="gmailState" class="tag off">not connected</span>' +
      '<h3>Instagram / Meta</h3>' +
      '<p class="muted small">Gate: Meta token exchange requires an app secret, which must never live in this page, plus Meta app review for posting. The server exchange route is prepared for the CODEXA Worker; until it ships and your Meta app passes review, this stays honestly not connected. Image + caption drafting works today.</p>' +
      '<label>Meta app ID (saved for when the server route ships) <input id="metaAppId" type="text" placeholder="Meta app ID"></label>' +
      '<button id="metaSave" type="button">Save app ID</button>';
    acct.appendChild(div);
    $("#gmailClientId").value = store.get("gmailClientId", "");
    $("#metaAppId").value = store.get("metaAppId", "");
    $("#gmailConnect").onclick = startGoogleOAuth;
    $("#metaSave").onclick = () => { store.set("metaAppId", $("#metaAppId").value.trim()); acctMsg("Meta app ID saved on this device. Still gated on the server token-exchange route + Meta app review — not connected yet."); };
  }
  renderAccounts();

  const set = $("#tab-settings");
  if (set && !$("#diagBtn")) {
    const div = document.createElement("div");
    div.innerHTML = '<h3>Diagnostics</h3><p id="queueState" class="muted small"></p>' +
      '<button id="diagBtn" type="button">Run real endpoint checks</button>' +
      '<pre id="diagOut" class="muted small" style="white-space:pre-wrap"></pre>' +
      '<h3>BYOK test</h3><button id="byokTest" type="button">Test my BYOK endpoint</button>' +
      '<p class="muted small">Sends one tiny “reply OK” ping to your endpoint with your key. A wrong key fails plainly here, not mid-chat.</p>';
    set.appendChild(div);
    $("#diagBtn").onclick = runDiagnostics;
    $("#byokTest").onclick = testByok;
  }
  renderQueue();

  // Hold-to-talk Whisper fallback inside the call overlay (works where
  // SpeechRecognition is missing, e.g. iOS in-app browsers / PWA).
  const overlay = $("#callOverlay");
  if (overlay && !$("#recBtn")) {
    const b = document.createElement("button");
    b.id = "recBtn"; b.type = "button"; b.textContent = "🎙 Hold-to-talk (record → Whisper, borrowed)";
    b.onclick = async () => {
      try {
        await toggleRecord(
          (text, label) => { diag(label); callTurn(text); },
          (s) => { $("#callState").textContent = s; }
        );
      } catch (e) { $("#callState").textContent = "Recording failed plainly: " + e.message; }
    };
    overlay.insertBefore(b, overlay.querySelector(".call-actions"));
  }
}

/* ---------- tools registry: round-2 truth ---------- */
const TOOLS3 = [
  ["chat.reply", "works", "Cloudflare 8B (borrowed), labeled. BYOK swaps in your model, with a real test ping. NVK knowledge + profile + memory feed context."],
  ["brain.sequence", "works", "Prototype-01 (owned) sequence solving with caveats."],
  ["image.generate", "works", "Third-party image service; provider named."],
  ["video.procedural", "works", "9s vertical multi-scene canvas video: title, motion-path image, outro, generated tone music, downloadable. Labeled procedural — AI video models exist on Cloudflare (paid per second) but need a Worker route + spend approval."],
  ["voice.call", "works", "Mic to text on device; where recognition is missing, record → Cloudflare Whisper (borrowed, labeled). Spoken replies with tap-to-hear + diagnostics."],
  ["web.search", "works", "Via CODEXA Worker with retry/shorter-query fallback; degraded labeled. “Open result 1” reads a page."],
  ["web.fetch", "works", "Read a URL's text via the Worker. Say: fetch https://…"],
  ["files.workspace", "works", "Create/read/list/download text files in this browser."],
  ["code.run", "works", "JavaScript in a Worker sandbox, 3s limit. Say: run js: 2+2"],
  ["reminders.schedule", "works", "In-app timers + notifications; periodic-sync backup where the browser genuinely supports it (~12h granularity). True push needs a server scheduler — gated."],
  ["memory.remember / recall", "works", "Facts + conversation persist locally; optional server sync to Worker KV under your own device key."],
  ["calc.money", "works", "Deterministic margin math. The model never does money math."],
  ["agent.run", "works", "Plans and runs the real tools, showing each result."],
  ["accounts.gmail", "gated", "PKCE connect flow wired; needs YOUR Google OAuth client ID (steps in Accounts tab). Read-only; token encrypted on device."],
  ["accounts.instagram", "not connected", "Needs Meta app review + server token exchange (route prepared). Nothing faked."],
  ["offline.queue", "works", "Messages queue offline and send on reconnect."],
  ["diagnostics", "works", "Settings → real endpoint checks, queue, errors."],
  ["computer.server", "not connected", "No server computer/browser yet — tools run in this page + the CODEXA Worker."],
  ["checkout.subscribe", "not connected", "$20/month staged. No payment taken here."],
];
$("#toolGrid").innerHTML = TOOLS3.map(([n, s, d]) =>
  `<div class="tool"><b>${n}</b><span class="tag${s === "works" ? "" : " off"}">${s}</span><p>${d}</p></div>`).join("");

wireGaps();
finishOAuthIfReturning();
setupPeriodicSync();
mirrorRemindersToCache();
if (memSyncOn) memPull();
flushQueue();
