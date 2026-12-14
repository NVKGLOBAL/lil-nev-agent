/* Node tests for crypto.js pure helpers. Run: node test-crypto.mjs
   Covers the PRD invariants: USD cost fixed while NVK amount is dynamic,
   meter never negative, bundles illustrative, sweep stub refuses,
   address validation. No mint/deploy/sign/transfer code exists to test. */
import { createRequire } from "module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const {
  CRYPTO_SERVICES, CRYPTO_BUNDLES, bundleCredits, simulateConversion,
  bundleQuote, runsPerBundle, meterDeduct, isAddress, shortAddress,
  treasurySweepStub, fmtUsd, fmtNvk,
} = require("./crypto.js");

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log((ok ? "✓ " : "✗ ") + name + (ok ? "" : ` got ${JSON.stringify(got)} want ${JSON.stringify(want)}`));
  ok ? pass++ : fail++;
};
const near = (name, got, want) => eq(name, Math.abs(got - want) < 1e-9, true);

// PRD illustrative service prices (§2b)
eq("service prices", CRYPTO_SERVICES.map(s => s.usdCents), [1, 5, 25, 100, 500]);

// USD-denominated: USD fixed, NVK dynamic (the core PRD mechanism)
const at10 = simulateConversion({ serviceId: "standard", qty: 20, nvkPriceUsd: 0.10 });
const at50 = simulateConversion({ serviceId: "standard", qty: 20, nvkPriceUsd: 0.50 });
eq("sim ok", at10.ok, true);
eq("usd fixed at $0.10", at10.usd, 1);
eq("usd fixed at $0.50", at50.usd, 1);
near("nvk at $0.10", at10.nvk, 10);
near("nvk at $0.50 (5x price, 1/5 NVK)", at50.nvk, 2);
eq("credits = cents", at10.credits, 100);
eq("labeled simulation", at10.simulation, true);

// Validation refuses nonsense instead of inventing numbers
eq("unknown service", simulateConversion({ serviceId: "nope", qty: 1, nvkPriceUsd: 1 }).ok, false);
eq("zero qty", simulateConversion({ serviceId: "small", qty: 0, nvkPriceUsd: 1 }).ok, false);
eq("zero price", simulateConversion({ serviceId: "small", qty: 1, nvkPriceUsd: 0 }).ok, false);
eq("negative price", simulateConversion({ serviceId: "small", qty: 1, nvkPriceUsd: -1 }).ok, false);
eq("NaN price", simulateConversion({ serviceId: "small", qty: 1, nvkPriceUsd: "x" }).ok, false);

// Illustrative bundles: 1 credit = $0.01 reference
eq("bundle credits", CRYPTO_BUNDLES.map(bundleCredits), [500, 2000, 5000]);
const q = bundleQuote(CRYPTO_BUNDLES[1], 0.10);
eq("builder usd", q.usd, 20);
near("builder nvk at sim $0.10", q.nvk, 200);
eq("runs per builder bundle (standard)", runsPerBundle(CRYPTO_BUNDLES[1], "standard"), 400);
eq("runs per starter bundle (extended)", runsPerBundle(CRYPTO_BUNDLES[0], "extended"), 1);

// Meter: deducts exactly, never negative, shortfall reported
eq("deduct ok", meterDeduct(2000, 100), { ok: true, balance: 1900, cost: 100, shortfall: 0 });
eq("deduct exact", meterDeduct(100, 100).balance, 0);
eq("deduct shortfall", meterDeduct(50, 100), { ok: false, balance: 50, cost: 100, shortfall: 50 });

// Wallet address validation (address only — nothing else is ever requested)
eq("valid address", isAddress("0x" + "a".repeat(40)), true);
eq("short address", shortAddress("0x1234567890abcdef1234567890abcdef12345678"), "0x1234…5678");
eq("invalid address", isAddress("0x123"), false);
eq("non-address", shortAddress("hello"), "");

// Treasury sweep stub refuses by design
const sweep = treasurySweepStub();
eq("sweep gated", [sweep.ok, sweep.gated], [false, true]);
eq("sweep says counsel", /counsel/i.test(sweep.reason), true);

// Formatting
eq("fmtUsd", fmtUsd(1), "$1.00");
eq("fmtNvk", fmtNvk(10), "10 NVK");

// Source-level guardrails: the only wallet RPC is eth_requestAccounts;
// no signing, no transactions, no mint/deploy calls anywhere in the file.
const src = readFileSync(new URL("./crypto.js", import.meta.url), "utf8");
eq("only eth_requestAccounts", [...src.matchAll(/method:\s*"([^"]+)"/g)].map(m => m[1]), ["eth_requestAccounts"]);
for (const banned of ["eth_sendTransaction", "personal_sign", "eth_sign", "signTypedData", "wallet_addEthereumChain"]) {
  eq("no " + banned, src.includes(banned), false);
}
eq("SIMULATION labeled in UI", (src.match(/SIMULATION/g) || []).length >= 5, true);
eq("counsel gate in UI", /Counsel gate/.test(src), true);
eq("offline no-crypto stated", /no crypto, no wallet, no account/.test(src), true);

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
