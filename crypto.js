"use strict";
/* Lil Nev — NVK utility / Cloud Credit layer (2026-12-13).
   Source: NVK Crypto Master PRD 2026-12-09 (utility A + Hybrid, locked).
   COUNSEL GATE, HARD: NVK is NOT minted, NOT deployed, NOT for sale, and
   has no market price. Launch is not authorized. Nothing in this file
   mints, deploys, sells, signs, or transfers anything.
   What is real here:
   - The conversion math (deterministic, node-tested): premium services are
     priced in USD, the NVK equivalent is derived from a user-set SIMULATED
     price, so the USD cost stays fixed while the NVK amount moves — the
     PRD's USD-denominated dynamic conversion, demonstrated.
   - The simulated Cloud Credit meter (browser-local, labeled SIMULATION
     on every surface; credits have no value and cannot be bought).
   - Read-only wallet connect: window.ethereum eth_requestAccounts,
     address only. No signing, no transactions, no balance/chain reads,
     address never stored or sent anywhere.
   What is gated/stubbed, labeled plainly in the UI:
   - Prepaid bundles are illustrative only (no checkout, no escrow).
   - Treasury sweep is a stub that refuses: spent NVK sweeping to the
     Sovereign Foundation Treasury needs counsel + audit + an authorized
     deployment first.
   - Offline/local CODEXA needs no crypto, no wallet, no account. Ever. */

/* ================= pure helpers (node-testable) ================= */
/* Illustrative USD reference prices from the PRD (§2b) — NOT adopted rates;
   real rates are set in the Q1 2027 testnet simulation. */
const CRYPTO_SERVICES = [
  { id: "small",    label: "Small inference",    usdCents: 1 },
  { id: "standard", label: "Standard inference", usdCents: 5 },
  { id: "advanced", label: "Advanced inference", usdCents: 25 },
  { id: "agent",    label: "Premium agent task", usdCents: 100 },
  { id: "extended", label: "Extended compute",   usdCents: 500 },
];
/* Illustrative prepaid bundles (PRD §2b): redeem once, deduct off-chain at
   zero gas. 1 Cloud Credit = $0.01 USD reference, non-transferable. */
const CREDIT_USD_CENTS = 1;
const CRYPTO_BUNDLES = [
  { id: "starter", label: "Starter", usdCents: 500 },
  { id: "builder", label: "Builder", usdCents: 2000 },
  { id: "studio",  label: "Studio",  usdCents: 5000 },
];
function bundleCredits(bundle) { return Math.round(bundle.usdCents / CREDIT_USD_CENTS); }

/* USD-denominated dynamic conversion, simulated. USD cost is fixed by the
   service; only the NVK equivalent moves with the simulated NVK price. */
function simulateConversion(input) {
  const svc = CRYPTO_SERVICES.find(s => s.id === (input && input.serviceId));
  if (!svc) return { ok: false, error: "unknown service" };
  const qty = Math.floor(Number(input.qty));
  if (!Number.isFinite(qty) || qty < 1 || qty > 100000) return { ok: false, error: "quantity must be 1–100000" };
  const price = Number(input.nvkPriceUsd);
  if (!Number.isFinite(price) || price <= 0 || price > 1000000) return { ok: false, error: "simulated NVK price must be above $0" };
  const usdCents = svc.usdCents * qty;
  const usd = usdCents / 100;
  return {
    ok: true, service: svc, qty, usdCents, usd,
    credits: Math.round(usdCents / CREDIT_USD_CENTS),
    nvk: usd / price,               // dynamic: moves with simulated price
    nvkPriceUsd: price,
    simulation: true,
  };
}
function bundleQuote(bundle, nvkPriceUsd) {
  const price = Number(nvkPriceUsd);
  if (!bundle || !Number.isFinite(price) || price <= 0) return { ok: false, error: "bad bundle or price" };
  const usd = bundle.usdCents / 100;
  return { ok: true, bundle, usd, credits: bundleCredits(bundle), nvk: usd / price, simulation: true };
}
function runsPerBundle(bundle, serviceId) {
  const svc = CRYPTO_SERVICES.find(s => s.id === serviceId);
  if (!svc || !bundle) return 0;
  return Math.floor(bundleCredits(bundle) / Math.round(svc.usdCents / CREDIT_USD_CENTS));
}
/* Simulated meter deduction. Never goes negative; shortfall is reported. */
function meterDeduct(balanceCredits, costCredits) {
  const bal = Math.max(0, Math.floor(Number(balanceCredits) || 0));
  const cost = Math.max(0, Math.floor(Number(costCredits) || 0));
  if (cost > bal) return { ok: false, balance: bal, cost, shortfall: cost - bal };
  return { ok: true, balance: bal - cost, cost, shortfall: 0 };
}
function isAddress(a) { return typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a); }
function shortAddress(a) { return isAddress(a) ? a.slice(0, 6) + "…" + a.slice(-4) : ""; }
/* Treasury sweep stub: refuses by design. No transfer code path exists. */
function treasurySweepStub() {
  return {
    ok: false, gated: true,
    reason: "Treasury sweep is gated: counsel review, independent audit, and an authorized deployment come first. Nothing was transferred — NVK is not minted or deployed.",
  };
}
function fmtUsd(usd) { return "$" + Number(usd).toFixed(2); }
function fmtNvk(nvk) {
  const n = Number(nvk);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", { maximumFractionDigits: n >= 100 ? 2 : 4 }) + " NVK";
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    CRYPTO_SERVICES, CRYPTO_BUNDLES, CREDIT_USD_CENTS, bundleCredits,
    simulateConversion, bundleQuote, runsPerBundle, meterDeduct,
    isAddress, shortAddress, treasurySweepStub, fmtUsd, fmtNvk,
  };
}
if (typeof document === "undefined") { /* node test mode: pure helpers only */ }
else {

/* ================= browser layer ================= */
const tabsNavC = $("#tabs");
if (tabsNavC && !tabsNavC.querySelector('[data-tab="crypto"]')) {
  const b = document.createElement("button");
  b.dataset.tab = "crypto"; b.textContent = "NVK Credits";
  tabsNavC.insertBefore(b, tabsNavC.querySelector('[data-tab="accounts"]'));
  b.onclick = () => {
    document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("active", x === b));
    document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x.id === "tab-crypto"));
  };
}

const mainC = document.querySelector("main");
if (mainC && !$("#tab-crypto")) {
  const sec = document.createElement("section");
  sec.id = "tab-crypto"; sec.className = "tab";
  sec.innerHTML =
    "<h2>NVK utility · Cloud Credits <span class=\"tag off\">SIMULATION</span></h2>" +
    '<p class="crypto-gate"><b>Counsel gate:</b> NVK is <b>not minted, not deployed, not for sale</b>, and has no market price. ' +
    "Launch is not authorized. This panel demonstrates the locked design from the Dec 9, 2026 PRD — the math and the read-only wallet check are real, " +
    "the credits are simulated and worthless, and every money-moving step is gated.</p>" +

    '<div class="tool"><b>What NVK is for</b><span class="tag">design locked</span>' +
    "<p><b>Free tier, forever:</b> local/offline CODEXA needs no crypto, no wallet, no account. " +
    "<b>Premium tier:</b> hosted cloud inference is metered in NVK Cloud Credits — NVK is the meter for the premium model, like usage credits. " +
    "Later, in priority order: agent-marketplace settlement, NVK OS premium services, membership, digital products. " +
    "Spent NVK would sweep to the Sovereign Foundation Treasury and re-circulate as ecosystem incentives — demand from real usage, not speculation. " +
    "No promise of appreciation, ever.</p></div>" +

    '<h3>Cloud Credit meter + conversion simulator — SIMULATION</h3>' +
    '<p class="muted">Services are priced in <b>USD</b>. The NVK equivalent is calculated at a conversion reference, so if NVK\'s price moved, ' +
    "the USD cost of a prompt would stay the same and only the NVK amount would change. Move the simulated price and watch: USD fixed, NVK dynamic. " +
    "The price below is invented by you for this simulation — NVK has no real price. Service prices are the PRD's illustrative references, not adopted rates.</p>" +
    '<div class="crypto-meter"><div><span class="crypto-meter-num" id="simBalance">0</span> ' +
    '<span class="muted">simulated Cloud Credits</span></div>' +
    '<div class="muted small" id="simMeterNote">1 credit = $0.01 USD reference · non-transferable · stored only in this browser · no value</div>' +
    '<div class="crypto-row"><button type="button" id="simReset">Reset simulation</button></div></div>' +
    '<label>Service (illustrative USD reference)<select id="simService">' +
      CRYPTO_SERVICES.map(s => '<option value="' + s.id + '">' + s.label + " — " + fmtUsd(s.usdCents / 100) + "</option>").join("") +
    "</select></label>" +
    '<label>Quantity<input id="simQty" type="number" min="1" max="100000" step="1" value="20"></label>' +
    '<label>Simulated NVK price (USD) — invented, not a market price' +
    '<input id="simPrice" type="number" min="0.0001" step="0.01" value="0.10"></label>' +
    '<input id="simPriceRange" type="range" min="0.01" max="2" step="0.01" value="0.10" ' +
    'aria-label="Simulated NVK price slider" style="width:100%;accent-color:var(--accent)">' +
    '<div class="tool" id="simOut" aria-live="polite"></div>' +
    '<div class="crypto-row"><button type="button" class="accent" id="simRun">Run simulated deduction</button></div>' +
    '<p class="muted small" id="simLog" aria-live="polite"></p>' +

    "<h3>Prepaid Cloud Credit bundles — illustrative only</h3>" +
    '<p class="muted">Design: redeem NVK once into escrow, mint non-transferable in-app credits, deduct per prompt off-chain at zero gas. ' +
    "Bundle rates would be recalibrated periodically to track compute costs. There is no checkout and no escrow — loading a bundle below only fills the simulated meter.</p>" +
    '<div id="bundleGrid" class="crypto-bundles"></div>' +

    "<h3>Wallet — read-only, address only</h3>" +
    '<div class="tool"><b>External wallet</b><span class="tag" id="walletTag">checking…</span>' +
    '<p id="walletState">Checking for an injected wallet (window.ethereum)…</p>' +
    "<p class=\"muted small\">Connect asks your wallet for your address and nothing else: no signing, no transactions, no balance or chain reads. " +
    "The address is shown shortened, kept only in this page's memory, and never stored or sent anywhere. " +
    "Phase 2 design: bring your own NVK from an external wallet first; card purchase later, only through a licensed third-party provider — never an in-house exchange or custody.</p>" +
    '<div class="crypto-row"><button type="button" id="walletConnect">Connect wallet (address only)</button>' +
    '<button type="button" id="walletForget" hidden>Forget address</button></div></div>' +

    "<h3>Treasury sweep — gated stub</h3>" +
    '<div class="tool"><b>Sovereign Foundation Treasury</b><span class="tag off">gated</span>' +
    '<p id="sweepState">Simulated spend so far: 0 credits. In the locked design, spent NVK sweeps to the treasury under an approved settlement design, ' +
    "with transparent accounting. That sweep does not exist yet.</p>" +
    '<div class="crypto-row"><button type="button" id="sweepBtn" aria-describedby="sweepLog">Sweep to treasury — gated</button></div>' +
    '<p class="muted small" id="sweepLog" aria-live="polite"></p></div>' +

    '<p class="muted small">Architecture facts (PRD, verified Dec 9, 2026): canonical cap 2,100,000,000 NVK, genesis-enforced with no mint module; ' +
    "minted 0, deployed 0. Base (ERC-20) is the proposed first public chain, H2 2027 at the earliest, only after counsel + independent audit; " +
    "Tri-Sophian Codex is the long-term infrastructure, not a second public token. Strategic liquidity stays locked until Phase 2 clears counsel. " +
    "Offline CODEXA never requires NVK.</p>";
  mainC.insertBefore(sec, $("#tab-accounts"));

  /* ----- simulated meter state (browser-local, labeled simulation) ----- */
  let simBalance = Math.max(0, Math.floor(store.get("simCredits", 0)) || 0);
  let simSpentCredits = Math.max(0, Math.floor(store.get("simSpentCredits", 0)) || 0);
  let simSpentNvk = Math.max(0, Number(store.get("simSpentNvk", 0)) || 0);
  const simLog = (t) => { $("#simLog").textContent = t; };

  function currentSim() {
    return simulateConversion({
      serviceId: $("#simService").value,
      qty: $("#simQty").value,
      nvkPriceUsd: $("#simPrice").value,
    });
  }
  function renderSim() {
    $("#simBalance").textContent = simBalance.toLocaleString("en-US");
    const r = currentSim();
    const out = $("#simOut");
    if (!r.ok) {
      out.innerHTML = "<b>SIMULATION</b><p>Fix the inputs: " + r.error + ".</p>";
    } else {
      out.innerHTML =
        "<b>" + r.qty + " × " + r.service.label + "</b><span class=\"tag off\">SIMULATION</span>" +
        "<p>USD cost (fixed): <b>" + fmtUsd(r.usd) + "</b> · credits deducted: <b>" + r.credits.toLocaleString("en-US") + "</b><br>" +
        "NVK equivalent at your simulated " + fmtUsd(r.nvkPriceUsd) + "/NVK: <b>" + fmtNvk(r.nvk) + "</b> " +
        '<span class="muted">(dynamic — change the simulated price; the USD cost does not move)</span></p>';
    }
    renderBundles();
    $("#sweepState").textContent =
      "Simulated spend so far: " + simSpentCredits.toLocaleString("en-US") + " credits (" +
      fmtNvk(simSpentNvk) + " at simulated prices). In the locked design, spent NVK sweeps to the " +
      "Sovereign Foundation Treasury under an approved settlement design, with transparent accounting. That sweep does not exist yet.";
  }
  function renderBundles() {
    const price = Number($("#simPrice").value);
    $("#bundleGrid").innerHTML = CRYPTO_BUNDLES.map(b => {
      const q = bundleQuote(b, price);
      const svcId = $("#simService").value;
      return '<div class="tool"><b>' + b.label + " — " + fmtUsd(b.usdCents / 100) + '</b><span class="tag off">illustrative</span>' +
        "<p>" + bundleCredits(b).toLocaleString("en-US") + " Cloud Credits" +
        (q.ok ? " · " + fmtNvk(q.nvk) + " at your simulated price" : "") +
        "<br>Runs of the selected service per bundle: " + runsPerBundle(b, svcId).toLocaleString("en-US") + "</p>" +
        '<button type="button" class="queue-btn" data-bundle="' + b.id + '">Load into simulated meter</button></div>';
    }).join("");
    document.querySelectorAll("[data-bundle]").forEach(btn => {
      btn.onclick = () => {
        const b = CRYPTO_BUNDLES.find(x => x.id === btn.dataset.bundle);
        simBalance += bundleCredits(b);
        store.set("simCredits", simBalance);
        simLog("SIMULATION: loaded the illustrative " + b.label + " bundle (" +
          bundleCredits(b).toLocaleString("en-US") + " credits). Nothing was bought; credits have no value.");
        renderSim();
      };
    });
  }
  ["simService", "simQty", "simPrice"].forEach(id =>
    $("#" + id).addEventListener("input", () => {
      if (id === "simPrice") $("#simPriceRange").value = Math.min(2, Math.max(0.01, Number($("#simPrice").value) || 0.01));
      renderSim();
    }));
  $("#simPriceRange").addEventListener("input", () => {
    $("#simPrice").value = Number($("#simPriceRange").value).toFixed(2);
    renderSim();
  });
  $("#simRun").onclick = () => {
    const r = currentSim();
    if (!r.ok) { simLog("SIMULATION: " + r.error + "."); return; }
    const d = meterDeduct(simBalance, r.credits);
    if (!d.ok) {
      simLog("SIMULATION: not enough simulated credits — need " + d.cost.toLocaleString("en-US") +
        ", have " + d.balance.toLocaleString("en-US") + " (short " + d.shortfall.toLocaleString("en-US") +
        "). Load an illustrative bundle above. The meter never goes negative.");
      return;
    }
    simBalance = d.balance;
    simSpentCredits += r.credits;
    simSpentNvk += r.nvk;
    store.set("simCredits", simBalance);
    store.set("simSpentCredits", simSpentCredits);
    store.set("simSpentNvk", simSpentNvk);
    simLog("SIMULATION: deducted " + r.credits.toLocaleString("en-US") + " credits for " + r.qty + " × " +
      r.service.label + " (" + fmtUsd(r.usd) + " fixed · " + fmtNvk(r.nvk) + " at your simulated price). " +
      "Balance: " + simBalance.toLocaleString("en-US") + " simulated credits. No real inference was billed and no NVK moved.");
    renderSim();
  };
  $("#simReset").onclick = () => {
    simBalance = 0; simSpentCredits = 0; simSpentNvk = 0;
    store.set("simCredits", 0); store.set("simSpentCredits", 0); store.set("simSpentNvk", 0);
    simLog("Simulation reset. Balance and simulated spend cleared from this browser.");
    renderSim();
  };

  /* ----- treasury sweep stub: refuses, no transfer path ----- */
  $("#sweepBtn").onclick = () => { $("#sweepLog").textContent = treasurySweepStub().reason; };

  /* ----- read-only wallet: address only, memory only ----- */
  let walletAddress = null;
  const eth = () => (typeof window !== "undefined" ? window.ethereum : undefined);
  function renderWallet(msg) {
    const has = !!(eth() && typeof eth().request === "function");
    $("#walletTag").textContent = walletAddress ? "address read" : has ? "wallet detected" : "no wallet detected";
    $("#walletTag").className = "tag" + (has || walletAddress ? "" : " off");
    $("#walletConnect").disabled = !has;
    $("#walletForget").hidden = !walletAddress;
    $("#walletState").textContent = msg || (walletAddress
      ? "Connected (read-only): " + shortAddress(walletAddress) + ". Address only — nothing signed, nothing sent, not stored."
      : has
        ? "An injected wallet is present. Connect reads your address only."
        : "No injected wallet in this browser, said plainly. The simulator above works without one — and offline CODEXA never needs a wallet.");
  }
  function onAccountsChanged(accounts) {
    walletAddress = Array.isArray(accounts) && isAddress(accounts[0]) ? accounts[0] : null;
    renderWallet(walletAddress ? undefined : "Wallet disconnected or locked. Address forgotten.");
  }
  $("#walletConnect").onclick = async () => {
    const provider = eth();
    if (!provider || typeof provider.request !== "function") { renderWallet(); return; }
    renderWallet("Asking your wallet for your address only…");
    try {
      const accounts = await provider.request({ method: "eth_requestAccounts" });
      if (!Array.isArray(accounts) || !isAddress(accounts[0])) {
        walletAddress = null;
        renderWallet("Wallet returned no usable address. Nothing was signed or sent.");
        return;
      }
      walletAddress = accounts[0];
      if (typeof provider.on === "function") provider.on("accountsChanged", onAccountsChanged);
      renderWallet();
    } catch (err) {
      walletAddress = null;
      renderWallet(err && err.code === 4001
        ? "You declined the address request in your wallet. Nothing was shared, signed, or sent."
        : "Wallet request failed plainly: " + ((err && err.message) || err) + ". Nothing was signed or sent.");
    }
  };
  $("#walletForget").onclick = () => {
    const provider = eth();
    if (provider && typeof provider.removeListener === "function") {
      try { provider.removeListener("accountsChanged", onAccountsChanged); } catch {}
    }
    walletAddress = null;
    renderWallet("Address forgotten from this page. (Your wallet may still list this site as connected — revoke it there if you want.)");
  };
  renderWallet();
  renderSim();
}

/* Tool registry truth entries (limit.js renders the grid before us). */
const gridC = $("#toolGrid");
if (gridC && !gridC.querySelector("[data-crypto-tool]")) {
  const entries = [
    ["credits.simulator", "works", "SIMULATION: USD-denominated dynamic conversion math, deterministic and node-tested. Simulated NVK price is user-invented; NVK has no market price."],
    ["credits.meter", "simulation", "Simulated Cloud Credit meter + illustrative prepaid bundles, browser-local. Credits have no value and cannot be bought."],
    ["wallet.readonly", "works", "Read-only injected-wallet connect: eth_requestAccounts, address only. No signing, no transactions, address never stored or sent."],
    ["treasury.sweep", "gated", "Stub that refuses: counsel + audit + authorized deployment first. No transfer code path exists."],
    ["token.nvk", "gated", "Not minted, not deployed, not for sale. 2.1B cap design locked Dec 9, 2026; launch not authorized (counsel gate)."],
  ];
  for (const [n, s, d] of entries) {
    const el = document.createElement("div");
    el.className = "tool"; el.dataset.cryptoTool = "1";
    el.innerHTML = "<b>" + n + '</b><span class="tag' + (s === "works" ? "" : " off") + '">' + s + "</span><p>" + d + "</p>";
    gridC.appendChild(el);
  }
}
}
