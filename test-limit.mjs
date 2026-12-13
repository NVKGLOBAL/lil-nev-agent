/* Node tests for limit.js pure helpers. Run: node test-limit.mjs */
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { parseSSEChunk, privacyScrub, rankMemories, validatePanel, panelPath } = require("./limit.js");

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log((ok ? "✓ " : "✗ ") + name + (ok ? "" : ` got ${JSON.stringify(got)} want ${JSON.stringify(want)}`));
  ok ? pass++ : fail++;
};

// SSE parsing, split across chunks
let buf = 'event: meta\ndata: {"tier":"workers-ai"}\n\nevent: delta\ndata: {"text":"Hel';
let r = parseSSEChunk(buf);
eq("sse first event", r.events.length, 1);
eq("sse meta tier", r.events[0].data.tier, "workers-ai");
r = parseSSEChunk(r.rest + 'lo"}\n\nevent: done\ndata: {"text":"Hello"}\n\n');
eq("sse delta across chunks", r.events[0].data.text, "Hello");
eq("sse done", r.events[1].event, "done");

// Privacy scrub
const s = privacyScrub("Mail me at a@b.com or call (555) 123-4567, 12 Main Street, zip 90210");
eq("scrub hits", s.hits.sort(), ["email", "phone", "street address", "zip code"].sort());
eq("scrub removes email", s.clean.includes("a@b.com"), false);
eq("scrub clean text untouched", privacyScrub("NVK Global ships it").hits, []);

// Memory ranking: keyword overlap wins, then recency
eq("rank overlap first", rankMemories(["likes tea", "dealer package $1,620", "lives by the sea"], "dealer package price?", 2)[0], "dealer package $1,620");
eq("rank limit", rankMemories(["a", "b", "c"], "zzz", 2).length, 2);

// Panel schema gate
eq("panel valid", validatePanel({ id: "p1", title: "T", source: "dream.latest", blocks: [{ type: "metric", label: "Cycle", path: "state.cycle" }] }).ok, true);
eq("panel script block rejected", validatePanel({ id: "p1", title: "T", blocks: [{ type: "script", text: "x" }] }).ok, false);
eq("panel bad source rejected", validatePanel({ id: "p1", title: "T", source: "evil.example", blocks: [{ type: "text", text: "x" }] }).ok, false);
eq("panel http link rejected", validatePanel({ id: "p1", title: "T", blocks: [{ type: "link", label: "x", href: "http://x.example" }] }).ok, false);
eq("panel https link ok", validatePanel({ id: "p1", title: "T", blocks: [{ type: "link", label: "x", href: "https://x.example" }] }).ok, true);
eq("panel path", panelPath({ state: { cycle: 33 } }, "state.cycle"), 33);
eq("panel path missing", panelPath({}, "a.b"), undefined);

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
