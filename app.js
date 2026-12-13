"use strict";
/* Lil Nev — NVK Agent.
   Honesty rules baked in:
   - Brain: Prototype-20 (owned) via the CODEXA Worker sovereign route.
   - Voice/chat model: Cloudflare 8B (borrowed), labeled on every reply.
   - Images: third-party image service via the Worker, provider named.
   - Money math: deterministic calculator in this file, never the model.
   - No feature is simulated; unavailable things say so plainly. */

const WORKER = "https://codexa.nvkglobal.workers.dev";
const $ = (s) => document.querySelector(s);
const store = {
  get(k, d) { try { const v = localStorage.getItem("lilnev." + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("lilnev." + k, JSON.stringify(v)); } catch {} },
};

let sovereign = store.get("sovereign", false);
let avatarChoice = store.get("avatar", "idle");
let bgChoice = store.get("bg", "nexus");
let memories = store.get("memories", []);
let history = []; // {role, text} for chat context (this session)

function setState(state, caption) {
  document.body.dataset.state = state;
  $("#stateBadge").textContent = state;
  const img = state === "working" && avatarChoice === "idle" ? window.NVK_AVATARS.working : window.NVK_AVATARS[avatarChoice];
  $("#stageAvatar").src = img;
  if (caption) $("#stageCaption").textContent = caption;
}
function applyAvatar() {
  $("#brandAvatar").src = window.NVK_AVATARS[avatarChoice];
  $("#callAvatar").src = window.NVK_AVATARS[avatarChoice];
  setState(document.body.dataset.state || "idle");
  document.querySelectorAll("#avatarPicker button").forEach(b =>
    b.classList.toggle("selected", b.dataset.avatar === avatarChoice));
}
function applyBg() {
  document.body.dataset.bg = bgChoice;
  document.querySelectorAll("#bgPicker button").forEach(b =>
    b.classList.toggle("selected", b.dataset.bg === bgChoice));
}

/* ---------- background: Flower of Life geometry, drawn for real ---------- */
function drawBg() {
  const c = $("#bgCanvas"), ctx = c.getContext("2d");
  c.width = innerWidth; c.height = innerHeight;
  ctx.clearRect(0, 0, c.width, c.height);
  const R = Math.min(c.width, c.height) / 7, cx = c.width / 2, cy = c.height / 2.4;
  ctx.strokeStyle = "rgba(55,182,255,.16)"; ctx.lineWidth = 1;
  const centers = [[0, 0]];
  for (let ring = 1; ring <= 2; ring++)
    for (let i = 0; i < 6 * ring; i++) {
      const a = (Math.PI / 3) * (i / ring) + (ring === 2 ? Math.PI / 6 : 0);
      centers.push([Math.cos(a) * R * ring, Math.sin(a) * R * ring]);
    }
  for (const [x, y] of centers) { ctx.beginPath(); ctx.arc(cx + x, cy + y, R, 0, Math.PI * 2); ctx.stroke(); }
  // Buga sphere: concentric orb rings
  ctx.strokeStyle = "rgba(25,194,166,.20)";
  for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(cx, cy, R * i * 0.62, 0, Math.PI * 2); ctx.stroke(); }
  // starfield
  ctx.fillStyle = "rgba(200,225,255,.5)";
  for (let i = 0; i < 130; i++) ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 1.4, 1.4);
}
addEventListener("resize", drawBg);

/* ---------- chat plumbing ---------- */
function addMsg(role, text, meta, imgSrc) {
  const div = document.createElement("div");
  div.className = "msg " + (role === "user" ? "user" : "agent");
  div.textContent = text;
  if (imgSrc) { const im = document.createElement("img"); im.className = "gen"; im.src = imgSrc; im.alt = text; div.appendChild(im); }
  if (meta) { const m = document.createElement("span"); m.className = "meta"; m.textContent = meta; div.appendChild(m); }
  $("#messages").appendChild(div);
  $("#messages").scrollTop = $("#messages").scrollHeight;
  return div;
}

const IDENTITY =
  "You are Lil Nev, the NVK Agent, built by NVK Global (Nature, Vision, Kindness). " +
  "Your brain is Prototype-20, owned by NVK. Your voice right now is a borrowed Cloudflare 8B model — say so plainly if asked, never claim to be another company's assistant. " +
  "Be direct, plain, and useful. Never invent facts, prices, or status. If you don't know, say so. " +
  "For money math, tell the user the built-in calculator handles it exactly.";

async function callWorkerChat(prompt) {
  const r = await fetch(WORKER + "/ai/generate", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, sovereign }),
  });
  if (!r.ok) throw new Error("chat endpoint HTTP " + r.status);
  return r.json();
}
async function callByok(prompt) {
  const base = store.get("byokBase", ""), model = store.get("byokModel", ""), key = store.get("byokKey", "");
  const r = await fetch(base.replace(/\/$/, "") + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }] }),
  });
  if (!r.ok) throw new Error("BYOK endpoint HTTP " + r.status);
  const j = await r.json();
  return { text: j.choices?.[0]?.message?.content || "(empty reply)", tier: "byok", model };
}

async function chatReply(userText) {
  const mem = memories.length ? "\nFacts you remember about the user:\n- " + memories.join("\n- ") : "";
  const ctx = history.slice(-6).map(h => (h.role === "user" ? "User: " : "Lil Nev: ") + h.text).join("\n");
  const prompt = IDENTITY + mem + (ctx ? "\n\nConversation so far:\n" + ctx : "") + "\n\nUser: " + userText + "\nLil Nev:";
  if (!sovereign && store.get("byokKey", "")) {
    const j = await callByok(prompt);
    return { text: j.text, meta: "Your model (" + j.model + ") via BYOK — your key, your endpoint." };
  }
  const j = await callWorkerChat(prompt);
  const meta = j.sovereign || j.tier === "sovereign"
    ? "Prototype-20 brain (owned) — no external model called."
    : "Cloudflare 8B (borrowed) voice · Prototype-20 brain (owned).";
  return { text: j.text || "(empty reply)", meta };
}

/* ---------- deterministic money calculator (never the model) ---------- */
function moneyCalc(text) {
  const num = (re) => { const m = text.match(re); return m ? parseFloat(m[1].replace(/,/g, "")) : null; };
  const cost = num(/(?:cost|landed|buy(?:ing)?(?:\s+price)?)\D{0,12}\$?([\d,]+(?:\.\d+)?)/i);
  const sell = num(/(?:sell|sale|price|retail)\D{0,12}\$?([\d,]+(?:\.\d+)?)/i);
  const taxPct = num(/tax\D{0,8}([\d.]+)\s*%/i) ?? 30;
  if (cost === null || sell === null) return null;
  const tax = sell * taxPct / 100, fees = sell * 0.029 + 0.30;
  const net = sell - tax - fees - cost;
  const f = (n) => "$" + n.toFixed(2);
  return `Exact math (built-in calculator, not the model):\nSale ${f(sell)} − tax ${taxPct}% (${f(tax)}) − card fees 2.9% + $0.30 (${f(fees)}) − cost ${f(cost)} = net ${f(net)}.`;
}

/* ---------- intent routing: image / memory / math / sequence / chat ---------- */
const IMAGE_RE = /\b(make|generate|draw|create|paint|render)\b[^.]*\b(image|picture|photo|drawing|art|illustration)\b|\/image\b/i;
const REMEMBER_RE = /^remember(?:\s+that)?\s+(.+)/i;
const SEQ_RE = /^\s*(?:next term|sequence)?\s*:?\s*([\d]+(?:\s*,\s*[\d]+){3,})\s*\??\s*$/i;

async function generateImage(prompt) {
  const r = await fetch(WORKER + "/image/generate", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: prompt + ". Flower of Life and Buga sphere geometry only. No hexagram, no six-pointed star. Letters NVK only if any text.", width: 768, height: 768 }),
  });
  if (!r.ok) throw new Error("image endpoint HTTP " + r.status);
  const provider = r.headers.get("X-Image-Provider") || "third-party image service";
  const blob = await r.blob();
  return { url: URL.createObjectURL(blob), provider };
}

async function handleUserText(text) {
  addMsg("user", text);
  history.push({ role: "user", text });
  setState("working", "Lil Nev is working…");
  try {
    let reply, meta = "", img = null;
    const rem = text.match(REMEMBER_RE);
    const seq = text.match(SEQ_RE);
    const money = moneyCalc(text);
    if (rem) {
      memories.push(rem[1].trim()); store.set("memories", memories); renderMemory();
      reply = "Remembered: " + rem[1].trim();
      meta = "Saved in this browser's memory.";
    } else if (IMAGE_RE.test(text)) {
      const subject = text.replace(/^.*?\b(?:image|picture|photo|drawing|art|illustration)\s+(?:of\s+)?/i, "").trim() || text;
      const out = await generateImage(subject);
      img = out.url;
      reply = "Made it: " + subject;
      meta = "Image by " + out.provider + " (third-party service, borrowed — the owned brain can't make images yet)." +
        (out.provider.includes("pollinations") ? " Fallback provider may stamp its logo on the corner." : "");
    } else if (money) {
      reply = money;
      meta = "Deterministic calculator in this page. The model did not do this math.";
    } else if (seq) {
      const j = await fetch(WORKER + "/ai/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: seq[1], sovereign: true }),
      }).then(r => r.json());
      reply = j.text; meta = "Prototype-20 brain (owned) — rule fit with its own caveat, no external model.";
    } else {
      const out = await chatReply(text);
      reply = out.text; meta = out.meta;
    }
    addMsg("agent", reply, meta, img);
    history.push({ role: "agent", text: reply });
    setState("idle", "Done. What's next?");
    return reply;
  } catch (e) {
    addMsg("agent", "That failed, plainly: " + e.message + ". Nothing was faked to cover it.", "Error surfaced, not simulated.");
    setState("idle", "Hit a real error — shown above.");
    return null;
  }
}

$("#composer").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = $("#input").value.trim(); if (!v) return;
  $("#input").value = ""; handleUserText(v);
});

/* ---------- suggestions ---------- */
const SUGGESTIONS = [
  "Make an image of a red signal orb over a city at night",
  "Remember that my dealer package is $1,620 a month",
  "Price check: cost 549, sell 3000, tax 30%",
  "2, 4, 6, 8, 10, 12",
  "Hi Lil Nev — what can you help me with today?",
  "Tell me about CODEXA, the deep brain behind you",
];
for (const s of SUGGESTIONS) {
  const b = document.createElement("button"); b.type = "button"; b.textContent = s;
  b.onclick = () => handleUserText(s);
  $("#suggestions").appendChild(b);
}

/* ---------- sovereign toggle ---------- */
function renderSovereign() {
  const b = $("#sovereignToggle");
  b.textContent = sovereign ? "Sovereign on" : "Sovereign off";
  b.setAttribute("aria-pressed", String(sovereign));
  $("#statusLine").textContent = sovereign
    ? "Sovereign: Prototype-20 brain (owned) only — no external model"
    : "Friendly companion of the NVK ecosystem · Prototype-20 brain (owned) · Cloudflare 8B voice (borrowed)";
}
$("#sovereignToggle").onclick = () => { sovereign = !sovereign; store.set("sovereign", sovereign); renderSovereign(); };

/* ---------- voice: mic input + call mode ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognizer = null, callActive = false, muted = false, speaking = false;

function speak(text, done) {
  const clean = text.replace(/[*#`>_]/g, "").slice(0, 600);
  const u = new SpeechSynthesisUtterance(clean);
  speaking = true; setState("speaking", "Lil Nev is speaking… tap End call to stop.");
  u.onend = u.onerror = () => { speaking = false; if (done) done(); };
  speechSynthesis.cancel(); speechSynthesis.speak(u);
  setTimeout(() => { if (speaking) { speechSynthesis.cancel(); speaking = false; if (done) done(); } }, 45000);
}
function listenOnce(onText, onFail) {
  if (!SR) return onFail("Speech recognition is not available in this browser.");
  recognizer = new SR();
  recognizer.lang = "en-US"; recognizer.interimResults = false; recognizer.continuous = false;
  let got = false;
  recognizer.onresult = (e) => { got = true; onText(e.results[0][0].transcript); };
  recognizer.onerror = (e) => onFail("Mic error: " + e.error);
  recognizer.onend = () => { if (!got && callActive && !muted && !speaking) setTimeout(() => callActive && listenOnce(onText, onFail), 600); };
  try { recognizer.start(); $("#callState").textContent = "Listening…"; }
  catch (e) { onFail("Mic could not start: " + e.message); }
}
async function callTurn(text) {
  $("#callTranscript").textContent = "You: " + text;
  $("#callState").textContent = "Thinking…";
  const reply = await handleUserText(text);
  if (!callActive) return;
  if (reply) {
    $("#callTranscript").textContent = "Lil Nev: " + reply;
    if (!muted) speak(reply, () => { if (callActive && !muted) listenOnce(callTurn, callFail); });
    else if (callActive) listenOnce(callTurn, callFail);
  } else if (callActive && !muted) listenOnce(callTurn, callFail);
}
function callFail(msg) {
  $("#callState").textContent = msg + " Typed mode: type below, Lil Nev still answers out loud.";
}
$("#callBtn").onclick = () => {
  callActive = true; muted = false; $("#muteBtn").textContent = "Mute";
  $("#callOverlay").hidden = false;
  // Prime TTS inside the tap gesture (iOS drops speech started later).
  const prime = new SpeechSynthesisUtterance(""); speechSynthesis.speak(prime);
  $("#callState").textContent = SR ? "Starting microphone…" : "No speech recognition here — typed mode.";
  $("#callTranscript").textContent = "";
  if (SR) listenOnce(callTurn, callFail);
};
$("#hangupBtn").onclick = () => {
  callActive = false; speechSynthesis.cancel();
  try { recognizer && recognizer.stop(); } catch {}
  $("#callOverlay").hidden = true; setState("idle", "Call ended.");
};
$("#muteBtn").onclick = () => {
  muted = !muted; $("#muteBtn").textContent = muted ? "Unmute" : "Mute";
  if (muted) { speechSynthesis.cancel(); try { recognizer && recognizer.stop(); } catch {} $("#callState").textContent = "Muted — mic off."; }
  else if (callActive) listenOnce(callTurn, callFail);
};
$("#callTypedForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = $("#callTyped").value.trim(); if (!v) return;
  $("#callTyped").value = ""; callTurn(v);
});
$("#micBtn").onclick = () => {
  if (!SR) { addMsg("agent", "Speech recognition isn't available in this browser — typing still works, and Call mode will say the same plainly.", "Honest fallback, no fake listening."); return; }
  setState("working", "Listening…");
  const wasCall = callActive; callActive = false;
  listenOnce((t) => { callActive = wasCall; handleUserText(t); },
             (m) => { callActive = wasCall; setState("idle", m); });
};

/* ---------- tool registry (honest status) ---------- */
const TOOLS = [
  ["chat.reply", "works", "Chat via Cloudflare 8B (borrowed), labeled. BYOK swaps in your model."],
  ["brain.sequence", "works", "Prototype-20 (owned) sequence solving with its own caveats."],
  ["image.generate", "works", "Third-party image service via the Worker; provider named on every image."],
  ["voice.call", "works", "Device speech recognition + spoken replies; typed fallback where recognition is unavailable."],
  ["memory.remember / recall", "works", "Browser-local memory, fed into chat. Say “remember that …”."],
  ["calc.money", "works", "Deterministic margin math in this page. The model never does money math."],
  ["agent.run", "works", "Plans steps and runs the real tools above, showing each result."],
  ["settings.avatar / background", "works", "Avatar and background pickers, saved in this browser."],
  ["web.search", "not connected", "No search key wired in this build. It will say so instead of inventing results."],
  ["checkout.subscribe", "not connected", "$20/month tier is staged. No payment is taken here yet."],
];
$("#toolGrid").innerHTML = TOOLS.map(([n, s, d]) =>
  `<div class="tool"><b>${n}</b><span class="tag${s === "works" ? "" : " off"}">${s}</span><p>${d}</p></div>`).join("");

/* ---------- agent run: plan + execute real tools ---------- */
$("#agentForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const task = $("#agentInput").value.trim(); if (!task) return;
  const list = $("#agentSteps"); list.innerHTML = "";
  const step = (t) => { const li = document.createElement("li"); li.textContent = t; list.appendChild(li); return li; };
  setState("working", "Agent run in progress…");
  step("Plan: inspect the task, run matching real tools, then summarize with the voice model.");
  const money = moneyCalc(task);
  if (money) step("calc.money → " + money);
  const rem = task.match(/remember(?:\s+that)?\s+(.+)/i);
  if (rem && !money) { memories.push(rem[1].trim()); store.set("memories", memories); renderMemory(); step("memory.remember → saved: " + rem[1].trim()); }
  if (IMAGE_RE.test(task)) {
    const li = step("image.generate → working…");
    try { const out = await generateImage(task); li.textContent = "image.generate → done via " + out.provider + " (third-party). See chat."; addMsg("agent", "Agent run image:", "Provider: " + out.provider, out.url); }
    catch (err) { li.textContent = "image.generate → failed plainly: " + err.message; }
  }
  if (!money && !rem && !IMAGE_RE.test(task)) step("No deterministic tool matched — routing to chat voice (borrowed, labeled).");
  const summary = await chatReply("Task: " + task + (money ? "\nVerified calculation: " + money : "") +
    "\nSummarize what was done in two short sentences. Do not redo any math.");
  step("Summary (" + summary.meta + "): " + summary.text);
  setState("idle", "Agent run finished.");
});

/* ---------- memory tab ---------- */
function renderMemory() {
  $("#memoryList").innerHTML = memories.length ? "" : '<li class="muted">Nothing remembered yet.</li>';
  memories.forEach((m, i) => {
    const li = document.createElement("li");
    li.innerHTML = "<span></span>";
    li.firstChild.textContent = m;
    const b = document.createElement("button"); b.textContent = "Forget";
    b.onclick = () => { memories.splice(i, 1); store.set("memories", memories); renderMemory(); };
    li.appendChild(b); $("#memoryList").appendChild(li);
  });
}
$("#memoryForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = $("#memoryInput").value.trim(); if (!v) return;
  memories.push(v); store.set("memories", memories); $("#memoryInput").value = ""; renderMemory();
});

/* ---------- settings: pickers + BYOK ---------- */
const AVATAR_LABELS = { idle: "Lil Nev (current)", working: "Lil Nev working", armor: "Armor NVK", orb: "Orb Android" };
for (const key of Object.keys(AVATAR_LABELS)) {
  const b = document.createElement("button"); b.type = "button"; b.dataset.avatar = key; b.title = AVATAR_LABELS[key];
  b.innerHTML = `<img alt="${AVATAR_LABELS[key]}">`; b.firstChild.src = window.NVK_AVATARS[key];
  b.onclick = () => { avatarChoice = key; store.set("avatar", key); applyAvatar(); };
  $("#avatarPicker").appendChild(b);
}
const BGS = { nexus: "linear-gradient(135deg,#062a3a,#0a4d3f)", violet: "linear-gradient(135deg,#2a1450,#57124a)",
              ember: "linear-gradient(135deg,#3a1406,#5c2a08)", plain: "#05070d" };
for (const [key, css] of Object.entries(BGS)) {
  const b = document.createElement("button"); b.type = "button"; b.dataset.bg = key; b.title = key;
  b.innerHTML = `<span class="swatch" style="background:${css}"></span>`;
  b.onclick = () => { bgChoice = key; store.set("bg", key); applyBg(); };
  $("#bgPicker").appendChild(b);
}
function renderByok() {
  $("#byokBase").value = store.get("byokBase", "");
  $("#byokModel").value = store.get("byokModel", "");
  $("#byokState").textContent = store.get("byokKey", "")
    ? "BYOK active: chat uses your model. Clear it to return to the free borrowed voice."
    : "BYOK off: chat uses the free Cloudflare 8B (borrowed) voice.";
}
$("#byokSave").onclick = () => {
  store.set("byokBase", $("#byokBase").value.trim());
  store.set("byokModel", $("#byokModel").value.trim());
  if ($("#byokKey").value.trim()) store.set("byokKey", $("#byokKey").value.trim());
  $("#byokKey").value = ""; renderByok();
};
$("#byokClear").onclick = () => { store.set("byokKey", ""); renderByok(); };

/* ---------- tabs ---------- */
document.querySelectorAll("#tabs button").forEach(b => b.onclick = () => {
  document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("active", x === b));
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.id === "tab-" + b.dataset.tab));
});

/* ---------- boot ---------- */
drawBg(); applyAvatar(); applyBg(); renderSovereign(); renderMemory(); renderByok();
setState("idle", "Hi, I'm Lil Nev — the friendly face of NVK. Ask me anything, make an image, or tap Call.");
addMsg("agent",
  "Hi, I'm Lil Nev — your friendly front door and companion in the NVK ecosystem. CODEXA is the deep brain behind me; my brain is Prototype-20, owned by NVK. My voice is a borrowed Cloudflare 8B model, labeled on every reply. " +
  "I can chat, take a voice call, make images (third-party service, provider named), remember facts in this browser, do exact money math with a real calculator, and run agent tasks with the tools below.",
  "Brain owned · voice borrowed · nothing simulated.");
