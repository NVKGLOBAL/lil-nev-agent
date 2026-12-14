/* Pure-helper tests for os3d.js (no WebGL needed): node test-os3d.mjs */
import { fibSphere, capParent, chaosRGB, turbulence } from "./os3d.js";
import assert from "node:assert";

/* Fibonacci lattice: unit length, deterministic (Order = crystalline) */
for (let i = 0; i < 12; i++) {
  const v = fibSphere(i, 12);
  assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-9, "unit sphere " + i);
  assert.deepEqual(v, fibSphere(i, 12), "deterministic " + i);
}
assert.notDeepEqual(fibSphere(0, 12), fibSphere(1, 12));

/* Capability -> parent section mapping (real registry names) */
assert.equal(capParent("chat.stream"), "chat");
assert.equal(capParent("brain.prototype-20"), "brain");
assert.equal(capParent("checkout.codexa-pro"), "checkout");
assert.equal(capParent("accounts.gmail"), "accounts");
assert.equal(capParent("web.search / fetch"), "tools");
assert.equal(capParent("os.visual-layer"), "settings");
assert.equal(capParent("credits.simulator"), "crypto");
assert.equal(capParent("wallet.readonly"), "crypto");
assert.equal(capParent("treasury.sweep"), "crypto");
assert.equal(capParent("unknown.thing"), "tools");

/* Chaos color endpoints: green Order -> red Chaos */
assert.deepEqual(chaosRGB(0), [0, 1, 0.53]);
assert.deepEqual(chaosRGB(1), [1, 0.28, 0.25]);
assert.ok(chaosRGB(0.5)[2] > 0.9, "balanced is cyan");
assert.deepEqual(chaosRGB(-5), chaosRGB(0));
assert.deepEqual(chaosRGB(5), chaosRGB(1));

/* Turbulence: exactly zero at Order, large at Chaos */
assert.deepEqual(turbulence(3, 1.5, 0), [0, 0, 0]);
const wild = turbulence(3, 1.5, 1);
assert.ok(Math.hypot(...wild) > 0.3, "chaos actually moves nodes");

console.log("test-os3d: all assertions passed");
