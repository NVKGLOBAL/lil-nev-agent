"use strict";
/* Lil Nev sprint 2026-12-12: tools, memory depth, procedural video,
   accounts honesty, TTS hardening, PWA. Real mechanisms only. */

/* ---------- NVK Global knowledge pack (public-safe only) ---------- */
const NVK_KNOWLEDGE = [
  "NVK Global = NEVIK: Nature, Vision, Kindness / Network, Visualize, Knowledge. Tagline: Experience the future today.",
  "Brands: NVK TIME MACHINE (round smartwatch, NVK OS), NVK Records / Headphone Hero (music, $10/month membership), CODEXA (AI you own forever; the deep brain — Prototype-20 owned brain, borrowed voice labeled), Lil Nev (the friendly front door / companion face of the NVK ecosystem, running on CODEXA tools; $20/month single tier, no bundle checkout yet), NVK Nexus ecosystem, NVK Clothing.",
  "Dealer listing service: monthly packages by lot size — 15 cars $600/mo, 30 $990, 60 $1,620, 150 $3,450, 300 $6,000, 1,000 $11,000, 2,000 $18,000, plus $150 per car sold. No free cars, no contract. Listings run inside the dealer's own accounts.",
  "Website Scorecard + Watch: $149 setup + $49/month. Speed-to-Lead Automation: $499 + $99/month.",
  "Canon: Headphone Heroes Book 1 = Awakening the Frequency. Book 2 = THE EXODUS. The Trade stays unanswered.",
  "Rules: NVK logo is the letters NVK only. Sacred geometry: Flower of Life and Buga sphere only, never a hexagram. Nothing fake: borrowed things are labeled borrowed.",
  "Style: Hyper-Signal anime, lettering reads N-V-K exactly, TIME MACHINE is round.",
].join("\n");
const _chatReply = chatReply;
chatReply = async function (userText) {
  const profile = store.get("profile", {});
  const prof = Object.entries(profile).filter(([, v]) => v).map(([k, v]) => k + ": " + v).join("; ");
  // Inject knowledge + profile by temporarily extending memories context:
  const extra = ["NVK Global knowledge:\n" + NVK_KNOWLEDGE, prof ? "User profile: " + prof : ""].filter(Boolean);
  const saved = memories.slice();
  memories.push(...extra);
  try { return await _chatReply(userText); } finally { memories.length = 0; memories.push(...saved); }
};

/* ---------- persistent conversation memory ---------- */
history = store.get("history", []).slice(-40);
const _handle = handleUserText;
function persistHistory() { store.set("history", history.slice(-40)); }

/* ---------- web search + fetch (CODEXA Worker, degraded-labeled) ---------- */
async function webSearch(q) {
  const r = await fetch(WORKER + "/search?q=" + encodeURIComponent(q));
  if (!r.ok) throw new Error("search endpoint HTTP " + r.status);
  const j = await r.json();
  const rows = (j.results || []).slice(0, 6);
  if (!rows.length) return { text: "Search returned no results for: " + q, meta: "Worker search (external, borrowed). Empty is empty — nothing invented." };
  const text = rows.map((x, i) => (i + 1) + ". " + x.title + "\n" + (x.snippet || "").replace(/<[^>]+>/g, "") + "\n" + x.url).join("\n\n");
  const degraded = j.degraded ? " Degraded: primary provider empty, fallback results shown." : "";
  return { text, meta: "Web search via CODEXA Worker (external sources, borrowed)." + degraded };
}
async function webFetch(url) {
  const r = await fetch(WORKER + "/fetch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
  if (!r.ok) throw new Error("fetch endpoint HTTP " + r.status);
  const j = await r.json();
  const clean = (j.text || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 3000);
  return { text: clean || "(page returned no readable text)", meta: "Fetched " + url + " via CODEXA Worker (status " + (j.status || "?") + "). Raw page text, trimmed." };
}

/* ---------- browser file workspace (localStorage) ---------- */
let files = store.get("files", {}); // name -> {content, updated}
function saveFiles() { store.set("files", files); renderFiles(); }
function renderFiles() {
  const el = $("#fileList"); if (!el) return;
  const names = Object.keys(files);
  el.innerHTML = names.length ? "" : '<li class="muted">No files yet. Say: create file notes.txt: hello</li>';
  for (const n of names) {
    const li = document.createElement("li");
    const span = document.createElement("span"); span.textContent = n + " (" + files[n].content.length + " chars)";
    const dl = document.createElement("button"); dl.textContent = "Download";
    dl.onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([files[n].content], { type: "text/plain" }));
      a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
    const del = document.createElement("button"); del.textContent = "Delete";
    del.onclick = () => { delete files[n]; saveFiles(); };
    li.append(span, dl, del); el.appendChild(li);
  }
}

/* ---------- JS code runner (Worker sandbox, 3s timeout) ---------- */
function runJS(code) {
  return new Promise((resolve) => {
    const src = "onmessage=e=>{let out=[];const console={log:(...a)=>out.push(a.map(String).join(' '))};try{const r=eval(e.data);postMessage({ok:true,out:out.join('\\n'),result:r===undefined?'':String(r)})}catch(err){postMessage({ok:false,out:out.join('\\n'),error:String(err)})}}";
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
    const t = setTimeout(() => { w.terminate(); resolve({ ok: false, error: "Timed out after 3 seconds (sandbox killed it)." }); }, 3000);
    w.onmessage = (e) => { clearTimeout(t); w.terminate(); resolve(e.data); };
    w.onerror = (e) => { clearTimeout(t); w.terminate(); resolve({ ok: false, error: e.message }); };
    w.postMessage(code);
  });
}

/* ---------- reminders (in-app timers + Notification where permitted) ---------- */
let reminders = store.get("reminders", []); // {text, at}
function armReminder(r) {
  const ms = r.at - Date.now();
  if (ms <= 0) return;
  setTimeout(() => {
    reminders = reminders.filter(x => x !== r); store.set("reminders", reminders); renderReminders();
    addMsg("agent", "Reminder: " + r.text, "In-app timer fired. Reminders run while Lil Nev is open.");
    if (window.Notification && Notification.permission === "granted") new Notification("Lil Nev reminder", { body: r.text });
    speak("Reminder. " + r.text);
  }, Math.min(ms, 2147483647));
}
function renderReminders() {
  const el = $("#reminderList"); if (!el) return;
  el.innerHTML = reminders.length ? "" : '<li class="muted">No reminders set. Say: remind me in 10 minutes to call the dealer</li>';
  for (const r of reminders) {
    const li = document.createElement("li");
    li.textContent = new Date(r.at).toLocaleTimeString() + " — " + r.text;
    el.appendChild(li);
  }
}
reminders = reminders.filter(r => r.at > Date.now()); reminders.forEach(armReminder);

/* ---------- procedural video (canvas motion, labeled — NOT an AI video model) ---------- */
async function makeProceduralVideo(subject) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream)
    throw new Error("This browser can't record canvas video (MediaRecorder unavailable).");
  let img = null, provider = "procedural canvas only";
  try {
    const out = await generateImage(subject);
    provider = out.provider;
    img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = out.url; });
  } catch (e) { /* honest fallback: pure procedural */ }
  const c = document.createElement("canvas"); c.width = 720; c.height = 720;
  const ctx = c.getContext("2d");
  const mime = ["video/mp4", "video/webm;codecs=vp9", "video/webm"].find(m => MediaRecorder.isTypeSupported(m)) || "";
  const rec = new MediaRecorder(c.captureStream(30), mime ? { mimeType: mime } : undefined);
  const chunks = []; rec.ondataavailable = e => chunks.push(e.data);
  const done = new Promise(res => rec.onstop = res);
  const t0 = performance.now(), DUR = 5000;
  rec.start();
  await new Promise(res => {
    (function frame(now) {
      const t = Math.min(1, (now - t0) / DUR);
      ctx.fillStyle = "#05070d"; ctx.fillRect(0, 0, 720, 720);
      if (img) { const s = 1 + t * 0.18; ctx.save(); ctx.translate(360, 360); ctx.scale(s, s); ctx.drawImage(img, -360, -360, 720, 720); ctx.restore(); }
      // Flower of Life overlay, rotating slowly (real drawn geometry)
      ctx.save(); ctx.translate(360, 360); ctx.rotate(t * Math.PI / 6);
      ctx.strokeStyle = "rgba(25,194,166,.55)"; ctx.lineWidth = 2;
      const R = 110;
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.arc(Math.cos(a) * R, Math.sin(a) * R, R, 0, Math.PI * 2); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      // signal orb pulse + caption
      const pr = 26 + Math.sin(t * Math.PI * 6) * 8;
      ctx.fillStyle = "rgba(229,72,77,.9)"; ctx.beginPath(); ctx.arc(360, 150, pr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#eaf2ff"; ctx.font = "600 30px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(subject.slice(0, 42), 360, 660);
      ctx.font = "20px sans-serif"; ctx.fillStyle = "#9db4d4";
      ctx.fillText("NVK · procedural motion, not an AI video model", 360, 692);
      if (t < 1) requestAnimationFrame(frame); else res();
    })(t0);
  });
  rec.stop(); await done;
  const blob = new Blob(chunks, { type: mime || "video/webm" });
  return { url: URL.createObjectURL(blob), provider, ext: (mime || "").includes("mp4") ? "mp4" : "webm" };
}

/* ---------- TTS hardening: prime, keep refs, watchdog, tap-to-hear ---------- */
let _utter = null, lastReply = "";
const _speakOrig = speak;
speak = function (text, done) {
  lastReply = text;
  const clean = text.replace(/[*#`>_]/g, "").slice(0, 600);
  if (!window.speechSynthesis) { showTapToHear("Speech output unavailable in this browser."); if (done) done(); return; }
  speechSynthesis.resume();
  const u = new SpeechSynthesisUtterance(clean);
  _utter = u; // keep reference alive (iOS GC bug)
  const voices = speechSynthesis.getVoices();
  const v = voices.find(v => /en[-_]US/i.test(v.lang)) || voices[0];
  if (v) u.voice = v;
  u.rate = 1.0;
  let started = false, finished = false;
  speaking = true; setState("speaking", "Lil Nev is speaking…");
  const finish = () => { if (!finished) { finished = true; speaking = false; if (done) done(); } };
  u.onstart = () => { started = true; hideTapToHear(); diag("TTS started"); };
  u.onend = finish;
  u.onerror = (e) => { diag("TTS error: " + e.error); showTapToHear("Voice was blocked. Tap to hear the reply."); finish(); };
  speechSynthesis.cancel();
  setTimeout(() => speechSynthesis.speak(u), 60);
  setTimeout(() => { if (!started && !finished) { diag("TTS never started (iOS gesture rule)"); showTapToHear("Voice needs a tap on iPhone. Tap to hear."); finish(); } }, 2500);
  setTimeout(() => { if (!finished) { speechSynthesis.cancel(); finish(); } }, 45000);
};
function showTapToHear(msg) {
  const b = $("#tapHearBtn"); if (!b) return;
  b.hidden = false; b.textContent = "🔊 " + msg;
  const d = $("#callDiag"); if (d && msg) d.textContent = msg;
}
function hideTapToHear() { const b = $("#tapHearBtn"); if (b) b.hidden = true; }
function diag(msg) { const d = $("#callDiag"); if (d) d.textContent = msg; }

/* ---------- intent layer on top of base handler ---------- */
const VIDEO_RE = /\b(make|generate|create|render)\b[^.]*\bvideo\b|\/video\b/i;
const SEARCH_RE = /^(?:search(?:\s+for)?|look\s+up|google)\s+(.+)/i;
const FETCH_RE = /^(?:fetch|read|open)\s+(https?:\/\/\S+)/i;
const URL_RE = /(https?:\/\/\S+)/;
const FILE_CREATE_RE = /^create file\s+([\w.\-]+)\s*:\s*([\s\S]+)/i;
const FILE_READ_RE = /^read file\s+([\w.\-]+)/i;
const CODE_RE = /^(?:run\s+(?:js|javascript|code)|code)\s*:\s*([\s\S]+)/i;
const REMIND_RE = /^remind me in\s+(\d+)\s*(seconds?|minutes?|hours?)\s+to\s+(.+)/i;

handleUserText = async function (text) {
  const t = text.trim();
  let m;
  const replyWith = (reply, meta, extra) => {
    addMsg("user", text); history.push({ role: "user", text });
    const div = addMsg("agent", reply, meta);
    if (extra) extra(div);
    history.push({ role: "agent", text: reply }); persistHistory();
    setState("idle", "Done. What's next?");
    return reply;
  };
  try {
    if (VIDEO_RE.test(t)) {
      addMsg("user", text); history.push({ role: "user", text });
      setState("working", "Making procedural video (5s)…");
      const subject = t.replace(/^.*?\bvideo\s+(?:of\s+)?/i, "").trim() || t;
      const out = await makeProceduralVideo(subject);
      const reply = "Made a 5-second video of " + subject + ". Honest label: procedural canvas motion over a generated image — not an AI video model yet.";
      const div = addMsg("agent", reply, "Image: " + out.provider + " (third-party). Motion: drawn in this page. Download below.");
      const vid = document.createElement("video"); vid.src = out.url; vid.controls = true; vid.playsInline = true;
      vid.style.cssText = "max-width:100%;border-radius:12px;display:block;margin-top:6px";
      const a = document.createElement("a"); a.href = out.url; a.download = "lil-nev-video." + out.ext;
      a.textContent = "Download video (" + out.ext.toUpperCase() + ")"; a.style.cssText = "display:block;margin-top:6px;color:var(--accent)";
      div.append(vid, a);
      history.push({ role: "agent", text: reply }); persistHistory();
      setState("idle", "Video done. What's next?");
      return reply;
    }
    if ((m = t.match(SEARCH_RE))) { setState("working", "Searching the web…"); const o = await webSearch(m[1]); return replyWith(o.text, o.meta); }
    if ((m = t.match(FETCH_RE)) || (/^(fetch|read|open)\b/i.test(t) && (m = t.match(URL_RE)))) {
      setState("working", "Fetching page…"); const o = await webFetch(m[1]); return replyWith(o.text, o.meta);
    }
    if ((m = t.match(FILE_CREATE_RE))) {
      files[m[1]] = { content: m[2], updated: Date.now() }; saveFiles();
      return replyWith("Saved file " + m[1] + " (" + m[2].length + " chars) in this browser. Download it from the Files tab.", "Browser file workspace (localStorage).");
    }
    if (/^list files$/i.test(t)) {
      const names = Object.keys(files);
      return replyWith(names.length ? "Files: " + names.join(", ") : "No files yet. Say: create file notes.txt: hello", "Browser file workspace.");
    }
    if ((m = t.match(FILE_READ_RE))) {
      return replyWith(files[m[1]] ? files[m[1]].content : "No file named " + m[1] + ".", "Browser file workspace.");
    }
    if ((m = t.match(CODE_RE))) {
      setState("working", "Running code in sandbox…");
      const o = await runJS(m[1]);
      const body = o.ok ? ((o.out ? o.out + "\n" : "") + (o.result !== "" ? "→ " + o.result : "(ran, no output)")) : "Error: " + o.error + (o.out ? "\n" + o.out : "");
      return replyWith(body, "JavaScript ran in an isolated Worker sandbox in this browser, 3s limit. No server computer yet.");
    }
    if ((m = t.match(REMIND_RE))) {
      const mult = /^h/i.test(m[2]) ? 3600000 : /^m/i.test(m[2]) ? 60000 : 1000;
      const r = { text: m[3].trim(), at: Date.now() + parseInt(m[1]) * mult };
      reminders.push(r); store.set("reminders", reminders); armReminder(r); renderReminders();
      if (window.Notification && Notification.permission === "default") Notification.requestPermission();
      return replyWith("Reminder set for " + new Date(r.at).toLocaleTimeString() + ": " + r.text,
        "In-app timer. Fires while Lil Nev is open; notification too if you allow it. No server scheduler yet.");
    }
  } catch (e) {
    return replyWith("That failed, plainly: " + e.message + ". Nothing was faked to cover it.", "Error surfaced, not simulated.");
  }
  const out = await _handle(text);
  persistHistory();
  return out;
};

/* ---------- tools registry refresh ---------- */
const TOOLS2 = [
  ["chat.reply", "works", "Cloudflare 8B (borrowed), labeled. BYOK swaps in your model. NVK knowledge + profile + memory feed context."],
  ["brain.sequence", "works", "Prototype-20 (owned) sequence solving with caveats."],
  ["image.generate", "works", "Third-party image service; provider named."],
  ["video.procedural", "works", "5s canvas-motion video over a generated image, downloadable. Labeled procedural — not an AI video model."],
  ["voice.call", "works", "Mic to text on device, spoken replies with tap-to-hear fallback + diagnostics."],
  ["web.search", "works", "Via CODEXA Worker; degraded fallback labeled when primary is empty. Say: search for …"],
  ["web.fetch", "works", "Read a URL's text via the Worker. Say: fetch https://…"],
  ["files.workspace", "works", "Create/read/list/download text files in this browser."],
  ["code.run", "works", "JavaScript in a Worker sandbox, 3s limit. Say: run js: 2+2"],
  ["reminders.schedule", "works", "In-app timers + notifications where permitted. Runs while app is open — no server scheduler yet."],
  ["memory.remember / recall", "works", "Facts + conversation persist in this browser across sessions."],
  ["calc.money", "works", "Deterministic margin math. The model never does money math."],
  ["agent.run", "works", "Plans and runs the real tools, showing each result."],
  ["accounts.gmail / instagram", "not connected", "Needs an OAuth backend server. Panel shows real status; nothing faked."],
  ["computer.server", "not connected", "No server computer/browser yet — tools run in this page + the CODEXA Worker."],
  ["checkout.subscribe", "not connected", "$20/month staged. No payment taken here."],
];
$("#toolGrid").innerHTML = TOOLS2.map(([n, s, d]) =>
  `<div class="tool"><b>${n}</b><span class="tag${s === "works" ? "" : " off"}">${s}</span><p>${d}</p></div>`).join("");

/* ---------- suggestions refresh ---------- */
const SUG2 = ["Hi Lil Nev — what can you help me with today?", "Tell me about CODEXA, the deep brain behind you", "Make a video of a cat", "Search for NVK Global", "Run js: [1,2,3].map(x=>x*x).join(',')",
  "Remind me in 10 minutes to check Marketplace", "Create file plan.txt: Ship Lil Nev sprint",
  "Make an image of a red signal orb over a city at night", "Price check: cost 549, sell 3000, tax 30%"];
$("#suggestions").innerHTML = "";
for (const s of SUG2) { const b = document.createElement("button"); b.type = "button"; b.textContent = s; b.onclick = () => handleUserText(s); $("#suggestions").appendChild(b); }

/* ---------- profile + files + reminders UI wiring ---------- */
function renderProfile() {
  const p = store.get("profile", {});
  for (const k of ["name", "role", "notes"]) { const el = $("#profile-" + k); if (el) el.value = p[k] || ""; }
}
const ps = $("#profileSave");
if (ps) ps.onclick = () => {
  store.set("profile", { name: $("#profile-name").value.trim(), role: $("#profile-role").value.trim(), notes: $("#profile-notes").value.trim() });
  addMsg("agent", "Profile saved in this browser and fed into chat.", "You control it; edit anytime in Memory tab.");
};
const ff = $("#fileForm");
if (ff) ff.addEventListener("submit", (e) => {
  e.preventDefault();
  const n = $("#fileName").value.trim(), c = $("#fileContent").value;
  if (!n) return;
  files[n] = { content: c, updated: Date.now() }; saveFiles();
  $("#fileName").value = ""; $("#fileContent").value = "";
});
renderFiles(); renderReminders(); renderProfile();

/* ---------- call overlay: tap-to-hear + diagnostics ---------- */
const th = $("#tapHearBtn");
if (th) th.onclick = () => { hideTapToHear(); if (lastReply) speak(lastReply); };
const _callBtn = $("#callBtn");
_callBtn.addEventListener("click", () => {
  // Real short prime inside the tap (empty utterance is dropped by iOS).
  try { const u = new SpeechSynthesisUtterance("Lil Nev here."); _utter = u; speechSynthesis.resume(); speechSynthesis.speak(u); } catch {}
  diag("Mic: " + (SR ? "recognition available" : "no recognition — typed mode") +
       " · Voice out: " + (window.speechSynthesis ? speechSynthesis.getVoices().length + " voices" : "unavailable") +
       " · Secure context: " + window.isSecureContext);
});

/* ---------- PWA ---------- */
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
