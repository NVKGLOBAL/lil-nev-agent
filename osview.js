"use strict";
/* NVK OS visual layer inside Lil Nev (2026-12-13).
   NvK: "integrate NVK os into lil Nev and codexa? It is the VISUAL layer."
   So this is not a separate product and not a real operating system: it is
   the NVK OS spatial design language as Lil Nev's front-door view.
   Borrowed from ~/workspace/nvk-ai-os-catchup components:
   - Dock.tsx: glass bottom dock, round icons, cyan open-dot, hover lift,
     horizontal scroll instead of overflow on narrow screens.
   - PanelManager.tsx ("Lattice Window Controller"): focus/bring-to-front,
     minimize, close, tile-grid, close-all.
   - spatial/Workspace2D.tsx: glass panels; on phones the spatial grid
     falls back to stacked full-width cards instead of cramming.
   - visuals/CssOrbGlow.tsx + CodexOrbSystem.tsx: saturated green CSS orb
     (radial core #00ff88 -> #059669, conic stream arcs, breathing halo),
     central orb with orbiting section nodes. Letters NVK only on the orb.
   - Flower of Life + Buga sphere geometry only (circles/ellipses; no
     star polygons, ever), driven by the existing Order/Chaos slider.
   Windows are Lil Nev's REAL sections, moved (not copied) into window
   frames, so every listener, form, and live CODEXA card keeps working.
   Closing a window or switching to Classic puts the node back exactly
   where it was. Nothing simulated, no new endpoints, $0. */

/* ================= pure helpers (node-testable) ================= */
const OS_WINDOWS = [
  { id: "chat", short: "Chat",     title: "Chat with Lil Nev",      icon: "◐", sel: "#chatPanel" },
  { id: "dream", short: "Dream",    title: "Dream of the day",       icon: "☾", sel: "#dreamCard" },
  { id: "weaver", short: "Weaver",   title: "Weaver proposal",        icon: "∿", sel: "#weaverCard" },
  { id: "brain", short: "Brain",    title: "Prototype-20 tester",    icon: "∑", sel: "#brainForm", closest: ".tool" },
  { id: "panels", short: "Panels",   title: "Generated panels",       icon: "▦", sel: "#genPanels" },
  { id: "checkout", short: "Pro", title: "CODEXA Pro checkout",    icon: "$", sel: "#planForm", closest: ".tool" },
  { id: "crypto", short: "Credits", title: "NVK Cloud Credits (simulation)", icon: "◉", sel: "#tab-crypto" },
  { id: "tools", short: "Tools",    title: "Tools",                  icon: "⚒", sel: "#tab-tools" },
  { id: "agent", short: "Agent",    title: "Agent run",              icon: "➤", sel: "#tab-agent" },
  { id: "memory", short: "Memory",   title: "Memory",                 icon: "✎", sel: "#tab-memory" },
  { id: "files",    short: "Files",    title: "File workspace",         icon: "▤", sel: "#tab-files" },
  { id: "accounts", short: "Accounts", title: "Accounts",               icon: "@", sel: "#tab-accounts" },
  { id: "settings", short: "Settings", title: "Settings",               icon: "⚙", sel: "#tab-settings" },
];
const OS_ORBIT = ["chat", "dream", "weaver", "brain", "panels", "checkout"];
function osWindowDef(id) { return OS_WINDOWS.find(w => w.id === id) || null; }
function osLayoutValid(v) { return v === "os" || v === "classic"; }
if (typeof module !== "undefined" && module.exports) {
  module.exports = { OS_WINDOWS, OS_ORBIT, osWindowDef, osLayoutValid };
}
if (typeof document === "undefined") { /* node test mode: pure helpers only */ }
else {

/* ================= browser layer ================= */
const OS_CODEXA_URL = "https://codexa.nvkglobal.workers.dev/";
let layout = osLayoutValid(store.get("layout", "os")) ? store.get("layout", "os") : "os";
const openWins = new Map(); // id -> {def, el, node, placeholder, minimized}
let zTop = 10, cascade = 0;

/* Flower of Life (overlapping circles) + Buga sphere (concentric rings
   and meridian ellipses). Circles and ellipses only. */
function flowerSvg() {
  const R = 52, c = 210, circles = [[c, c]];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    circles.push([c + Math.cos(a) * R, c + Math.sin(a) * R]);
    const a2 = a + Math.PI / 6;
    circles.push([c + Math.cos(a2) * R * 1.732, c + Math.sin(a2) * R * 1.732]);
    circles.push([c + Math.cos(a) * R * 2, c + Math.sin(a) * R * 2]);
  }
  const fol = circles.map(([x, y]) =>
    '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + R + '"/>').join("");
  let buga = "";
  for (const r of [64, 96, 128]) buga += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" class="os-buga"/>';
  for (const rx of [34, 74, 112]) buga += '<ellipse cx="' + c + '" cy="' + c + '" rx="' + rx + '" ry="128" class="os-buga"/>';
  buga += '<ellipse cx="' + c + '" cy="' + c + '" rx="128" ry="40" class="os-buga"/>';
  return '<svg class="os-flower" viewBox="0 0 420 420" aria-hidden="true">' + fol + buga +
    '<circle cx="' + c + '" cy="' + c + '" r="158" class="os-flower-rim"/></svg>';
}

/* ---------- build the OS desktop ---------- */
const mainEl = document.querySelector("main");
const osView = document.createElement("section");
osView.id = "osView";
osView.setAttribute("aria-label", "NVK OS visual layer — spatial front door");
osView.innerHTML =
  '<div class="os-desktop" id="osDesktop">' +
    '<div class="os3d-stage" id="os3dStage" aria-label="3D NVK orb and section node web">' +
      '<div class="os3d-labels"></div>' +
      '<p class="os3d-loading muted small">Loading 3D…</p>' +
      '<p class="os3d-hint muted small">Drag to rotate · tap a node to open it · Order/Chaos slider drives the scene</p>' +
    '</div>' +
    flowerSvg() +
    '<div class="os-orb-wrap">' +
      '<button type="button" id="osOrb" aria-label="NVK orb — open chat with Lil Nev">' +
        '<span class="os-orb-halo"></span><span class="os-orb-arcs"></span>' +
        '<span class="os-orb-arcs os-orb-arcs2"></span><span class="os-orb-core"></span>' +
        '<span class="os-orb-letters">NVK</span>' +
      '</button>' +
      '<p class="os-orb-caption">Lil Nev · front door to CODEXA</p>' +
      '<p class="os-status" id="osStatus" role="status"></p>' +
      '<p class="os-dreamline muted small" id="osDreamLine"></p>' +
    '</div>' +
    '<div class="os-orbit" aria-label="Spatial section nodes">' +
      OS_ORBIT.map((id, i) => {
        const d = osWindowDef(id);
        const side = i < 3 ? "left:4%" : "right:4%";
        const top = 84 + (i % 3) * 104;
        return '<button type="button" class="os-node" data-os-open="' + id + '" style="' + side + ';top:' + top + 'px">' +
          '<span aria-hidden="true">' + d.icon + '</span>' + d.title + '</button>';
      }).join("") +
    '</div>' +
    '<div class="os-toolbar" role="group" aria-label="Window controls">' +
      '<span class="os-toolbar-label">NVK OS visual layer</span>' +
       '<button type="button" id="osTileBtn" aria-pressed="false" title="Panel layout: tap for Orbit / Grid / Stack">Orbit</button>' +
      '<button type="button" id="osCloseAllBtn">Close all</button>' +
      '<button type="button" id="osClassicBtn">Classic view</button>' +
    '</div>' +
    '<div id="osWindows"></div>' +
  '</div>' +
  '<p class="os-honest muted small">Honest label: this is the NVK OS <b>visual layer</b> — a real-time 3D spatial front door (three.js, vendored in this repo, no CDN), not a real operating system. ' +
  'The node web is Lil Nev\'s real sections + capability registry (bright = works, dim = gated/not connected). If WebGL is unavailable it falls back to the 2D desktop. ' +
  'Every window the dock opens is a real Lil Nev section (chat, live CODEXA dream, Weaver mirror, Prototype-20 tester, generated panels, checkout), ' +
  'moved into a window frame. Brain owned (Prototype-20), voice borrowed (Cloudflare 8B), labeled plain. ' +
  'Order/Chaos slider above drives the orb and geometry, in both views.</p>' +
  '<nav class="os-dock" id="osDock" aria-label="NVK OS dock — open a section window">' +
    OS_WINDOWS.map(d =>
      '<button type="button" class="os-dock-btn" data-os-open="' + d.id + '" aria-pressed="false" title="Open ' + d.title + '">' +
      '<span class="os-dock-icon" aria-hidden="true">' + d.icon + '</span>' +
      '<span class="os-dock-label">' + d.short + '</span>' +
      '<span class="os-dock-dot" aria-hidden="true"></span></button>').join("") +
    '<a class="os-dock-btn" href="' + OS_CODEXA_URL + '" target="_blank" rel="noopener" title="Open CODEXA, the deep brain">' +
      '<span class="os-dock-icon" aria-hidden="true">◎</span><span class="os-dock-label">CODEXA</span></a>' +
  '</nav>';
mainEl.insertBefore(osView, mainEl.firstChild);

/* Layout switcher in the header (always reachable, both views). */
const layoutBtn = document.createElement("button");
layoutBtn.id = "layoutToggle";
layoutBtn.className = "pill";
layoutBtn.type = "button";
document.querySelector(".head-actions")?.prepend(layoutBtn);
layoutBtn.onclick = () => setLayout(layout === "os" ? "classic" : "os");

/* Onboarding card (limit.js puts it on the classic stage): in OS view the
   stage is hidden, so move the card onto the desktop and point its
   buttons at windows instead of hidden tabs. */
const onboard = document.querySelector(".onboard");
if (onboard) {
  osView.querySelector(".os-desktop").insertBefore(onboard, $("#osWindows"));
  const dreamBtn = onboard.querySelector("#onboardDream");
  if (dreamBtn) {
    const orig = dreamBtn.onclick;
    dreamBtn.onclick = () => { openWindow("dream"); if (orig) orig(); };
  }
  const tryBtn = onboard.querySelector("#onboardTry");
  if (tryBtn) {
    const orig = tryBtn.onclick;
    tryBtn.onclick = () => { openWindow("chat"); if (orig) orig(); };
  }
}

/* ---------- window manager (PanelManager, simplified honestly) ---------- */
function resolveNode(def) {
  const el = document.querySelector(def.sel);
  if (!el) return null;
  return def.closest ? el.closest(def.closest) : el;
}
function syncDock() {
  document.querySelectorAll(".os-dock-btn[data-os-open]").forEach(b => {
    const open = openWins.has(b.dataset.osOpen);
    b.classList.toggle("open", open);
    b.setAttribute("aria-pressed", String(open));
  });
}
function fitDesktop() {
  const desk = $("#osDesktop");
  if (!desk || innerWidth < 700 || desk.classList.contains("tiled")) { if (desk) desk.style.minHeight = ""; return; }
  let bottom = document.body.classList.contains("os3d-on") ? 720 : 560;
  openWins.forEach(w => { if (!w.minimized) bottom = Math.max(bottom, w.el.offsetTop + w.el.offsetHeight + 24); });
  desk.style.minHeight = bottom + "px";
}
function focusWindow(id) {
  const w = openWins.get(id);
  if (!w) return;
  w.el.style.zIndex = ++zTop;
  openWins.forEach((x, k) => x.el.classList.toggle("focused", k === id));
}
function openWindow(id) {
  const def = osWindowDef(id);
  if (!def) return;
  const existing = openWins.get(id);
  if (existing) {
    existing.minimized = false;
    existing.el.classList.remove("minimized");
    focusWindow(id); fitDesktop(); syncDock();
    existing.el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return;
  }
  const node = resolveNode(def);
  if (!node) return; // section genuinely absent: no fake window
  const placeholder = document.createComment("os-window:" + id);
  node.parentNode.insertBefore(placeholder, node);
  const el = document.createElement("section");
  el.className = "os-window";
  el.dataset.osWindow = id;
  el.setAttribute("aria-label", def.title + " window");
  el.innerHTML =
    '<div class="os-win-head"><span class="os-win-title"><span aria-hidden="true">' + def.icon + '</span> ' + def.title + '</span>' +
    '<span class="os-win-actions">' +
     '<button type="button" data-os-pin aria-pressed="false" aria-label="Pin ' + def.title + '" title="Pin — keep visible">📌</button>' +
    '<button type="button" data-os-min aria-label="Minimize ' + def.title + '">–</button>' +
    '<button type="button" data-os-close aria-label="Close ' + def.title + '">×</button>' +
    '</span></div><div class="os-win-body"></div>';
  el.querySelector(".os-win-body").appendChild(node);
  /* Cascade placement on the spatial desktop (desktop widths only;
     phones stack cards full-width via CSS). */
  const deskW = $("#osDesktop").clientWidth || innerWidth;
  const winW = id === "chat" ? 640 : 540;
  const off = (cascade++ % 5) * 34;
  el.style.left = Math.max(8, Math.min(deskW / 2 - winW / 2 + off, Math.max(8, deskW - winW - 8))) + "px";
  el.style.top = (document.body.classList.contains("os3d-on") ? 584 : 448) + off + "px";
  $("#osWindows").appendChild(el);
  openWins.set(id, { def, el, node, placeholder, minimized: false });
  el.addEventListener("pointerdown", () => focusWindow(id));
  el.querySelector("[data-os-close]").onclick = () => closeWindow(id);
  el.querySelector("[data-os-min]").onclick = () => {
    const w = openWins.get(id);
    w.minimized = true; el.classList.add("minimized"); fitDesktop(); syncDock();
  };
  const pinBtn = el.querySelector("[data-os-pin]");
  const syncPin = () => { const p = pinnedWins.has(id); el.classList.toggle("pinned", p); pinBtn.setAttribute("aria-pressed", String(p)); };
  pinBtn.onclick = () => { pinnedWins.has(id) ? pinnedWins.delete(id) : pinnedWins.add(id); savePins(); syncPin(); };
  syncPin();
  makeDraggable(el, el.querySelector(".os-win-head"));
  focusWindow(id); fitDesktop(); syncDock();
  if (id === "chat") setTimeout(() => $("#input")?.focus({ preventScroll: true }), 60);
}

/* 3D multi-panel parity with CODEXA (2026-12-15): pin windows +
   Orbit/Grid/Stack arrange. Pins persist; pinned survive Close all. */
let osPanelLayout = "orbit";
const pinnedWins = new Set(JSON.parse(localStorage.getItem("lilnev_pinned_windows") || "[]"));
function savePins(){ try{ localStorage.setItem("lilnev_pinned_windows", JSON.stringify([...pinnedWins])); }catch(e){} }
function arrangeWindows(){
  const desk = $("#osDesktop");
  const wins = [...openWins.values()].filter(w => !w.minimized);
  desk.classList.toggle("tiled", osPanelLayout === "grid");
  const btn = $("#osTileBtn"); if (btn) btn.textContent = osPanelLayout[0].toUpperCase() + osPanelLayout.slice(1);
  if (osPanelLayout === "grid" || innerWidth < 700) { wins.forEach(w => w.el.style.transform = ""); fitDesktop(); return; }
  const deskW = desk.clientWidth || innerWidth;
  const top = wins.reduce((a,w) => (+w.el.style.zIndex||0) > (+a.el.style.zIndex||0) ? w : a, wins[0]);
  const baseY = document.body.classList.contains("os3d-on") ? 584 : 448;
  wins.forEach((w,i) => {
    if (osPanelLayout === "stack") {
      w.el.style.width = Math.min(600, deskW - 32) + "px";
      w.el.style.left = Math.max(8, deskW/2 - 300 + i*30) + "px";
      w.el.style.top = baseY + i*28 + "px";
      w.el.style.transform = "";
    } else { /* orbit: focused centre-stage flat, others ringed + 3D tilt */
      const focused = w === top;
      const others = wins.filter(x => x !== top);
      const idx = others.indexOf(w);
      const angle = -Math.PI/2 + (idx / Math.max(1, others.length)) * Math.PI * 2;
      const rw = focused ? Math.min(640, deskW*0.62) : Math.max(300, Math.min(440, deskW*0.42));
      w.el.style.width = rw + "px";
      w.el.style.left = Math.max(4, Math.min(deskW - rw - 4, deskW/2 + (focused ? 0 : Math.cos(angle)*(deskW/2 - rw/2 - 4)) - rw/2)) + "px";
      w.el.style.top = baseY + (focused ? 0 : Math.sin(angle)*120 + 120) + "px";
      const dx = focused ? 0 : Math.cos(angle);
      w.el.style.transform = focused ? "" : "perspective(1100px) rotateY(" + (-dx*18) + "deg) scale(.96)";
    }
  });
  fitDesktop();
}
function closeWindow(id) {
  const w = openWins.get(id);
  if (!w) return;
  w.placeholder.parentNode.insertBefore(w.node, w.placeholder);
  w.placeholder.remove();
  w.el.remove();
  openWins.delete(id);
  fitDesktop(); syncDock();
}
function closeAllWindows() { [...openWins.keys()].filter(id => !pinnedWins.has(id)).forEach(closeWindow); }
function makeDraggable(el, handle) {
  handle.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button") || innerWidth < 700 || $("#osDesktop").classList.contains("tiled")) return;
    const desk = $("#osDesktop").getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    handle.setPointerCapture(e.pointerId);
    const move = (ev) => {
      el.style.left = Math.max(0, Math.min(ev.clientX - desk.left - dx, desk.width - 120)) + "px";
      el.style.top = Math.max(0, ev.clientY - desk.top - dy) + "px";
      fitDesktop();
    };
    const up = () => { handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
  });
}
document.querySelectorAll("[data-os-open]").forEach(b =>
  b.addEventListener("click", () => openWindow(b.dataset.osOpen)));
$("#osOrb").onclick = () => openWindow("chat");
$("#osClassicBtn").onclick = () => setLayout("classic");
$("#osCloseAllBtn").onclick = closeAllWindows;
$("#osTileBtn").onclick = (e) => {
  const order = ["orbit", "grid", "stack"];
  osPanelLayout = order[(order.indexOf(osPanelLayout) + 1) % order.length];
  e.currentTarget.setAttribute("aria-pressed", String(osPanelLayout !== "orbit"));
  arrangeWindows();
};
/* Actions inside windows that produce chat replies must surface chat:
   dream art button and generated-panel prompt buttons call
   handleUserText, whose reply lands in the chat section. */
osView.addEventListener("click", (e) => {
  if (e.target.closest("#dreamArtBtn") || e.target.closest(".gen-panel button")) openWindow("chat");
}, true);
addEventListener("resize", fitDesktop);

/* ---------- live status strip: mirrors real DOM state, invents none --- */
function syncStatus() {
  const el = $("#osStatus");
  if (!el) return;
  const state = document.body.dataset.state || "idle";
  const oc = document.querySelector(".oc-val")?.textContent || "";
  const sovereignOn = $("#sovereignToggle")?.getAttribute("aria-pressed") === "true";
  el.textContent = "Lil Nev is " + state + (oc ? " · " + oc : "") +
    (sovereignOn ? " · sovereign (owned brain only)" : " · voice borrowed, labeled");
  const dream = $("#stageDream")?.textContent || "";
  const dl = $("#osDreamLine");
  if (dl && dl.textContent !== dream) dl.textContent = dream;
}
setInterval(syncStatus, 1000);

/* ---------- real 3D layer: lazy, OS View only, 2D fallback ---------- */
let os3dHandle = null, os3dStarted = false;
function ensure3d() {
  if (os3dStarted) { os3dHandle?.setActive(true); return; }
  os3dStarted = true;
  document.body.classList.add("os3d-on"); // reserve stage; removed on failure
  import("./os3d.js?v=2")
    .then(m => m.initOs3d($("#os3dStage"), {
      sections: OS_WINDOWS,
      open: openWindow,
      isOpen: id => openWins.has(id),
      capabilities: () => [...document.querySelectorAll("#toolGrid .tool")].map(t => ({
        name: t.querySelector("b")?.textContent || "",
        status: t.querySelector(".tag")?.textContent.trim() || "",
      })).filter(c => c.name),
    }))
    .then(h => { os3dHandle = h; fitDesktop(); })
    .catch(err => {
      console.warn("OS 3D unavailable, 2D desktop stays:", err);
      document.body.classList.remove("os3d-on");
      document.body.dataset.os3d = "fallback";
      fitDesktop();
    });
}

/* ---------- layout switch: OS front door <-> classic ---------- */
function setLayout(next) {
  layout = osLayoutValid(next) ? next : "os";
  store.set("layout", layout);
  document.body.dataset.layout = layout;
  document.body.classList.add("os-ready");
  layoutBtn.textContent = layout === "os" ? "Classic view" : "OS View";
  layoutBtn.setAttribute("aria-pressed", String(layout === "os"));
  layoutBtn.title = layout === "os"
    ? "Switch to the classic stacked layout"
    : "Switch to the NVK OS spatial visual layer";
  if (layout === "classic") { closeAllWindows(); os3dHandle?.setActive(false); }
  else {
    ensure3d(); // lazy: three.js loads only when OS View is shown
    if (!openWins.size) openWindow("chat"); // front door opens usable
  }
  syncStatus(); fitDesktop();
}
setLayout(layout);

/* Manifest shortcuts + deep links, wired for real. */
if (location.hash === "#codexa") { setLayout("os"); openWindow("dream"); }
else if (location.hash === "#call") { $("#callBtn")?.click(); }
else if (location.hash === "#crypto") { setLayout("os"); openWindow("crypto"); }
else if (location.hash === "#classic") setLayout("classic");
else if (location.hash === "#os") setLayout("os");

/* Tool registry truth entry (limit.js renders the grid before us). */
const grid = $("#toolGrid");
if (grid && !grid.querySelector("[data-os-tool]")) {
  const d = document.createElement("div");
  d.className = "tool"; d.dataset.osTool = "1";
  d.innerHTML = "<b>os.visual-layer</b><span class=\"tag\">works</span>" +
    "<p>NVK OS 3D visual layer as the front door: three.js orb + node web (vendored, no CDN), dock, draggable windows over Lil Nev's real sections. WebGL failure falls back to 2D. " +
    "Visual layer only — not a real operating system. Classic view one tap away, choice remembered.</p>";
  grid.appendChild(d);
}
}
