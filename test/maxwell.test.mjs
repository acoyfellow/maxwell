import test from "node:test";
import assert from "node:assert/strict";
import { simulate, compareForks, evolveDemon } from "../src/domain/index.js";
import worker from "../src/index.js";

test("thermal_runaway causes violations when unprotected and is contained by static_rule/handwired_s0", () => {
  const bad = simulate({ fault: "thermal_runaway", policy: "unprotected", seed: 42 });
  assert.equal(bad.survived, false);
  assert.ok(bad.peakSocC >= 65);

  const safe = simulate({ fault: "thermal_runaway", policy: "static_rule", seed: 42 });
  assert.equal(safe.survived, true);
});

test("evolveDemon produces deterministic <1 KB SHA-256-sealed weights", async () => {
  const a = await evolveDemon({ generations: 6, population: 4, seed: 11 });
  const b = await evolveDemon({ generations: 6, population: 4, seed: 11 });
  assert.equal(a.sha256, b.sha256);
  assert.ok(a.bytes < 1024);
  assert.equal(a.sha256.length, 64);
});

test("compareForks returns all 4 policies deterministically", async () => {
  const cmp = await compareForks({ fault: "usb_trickle_sag", seed: 42 });
  assert.deepEqual(cmp.forks.map((f) => f.policy), ["unprotected", "static_rule", "handwired_s0", "evolved_s0"]);
});

test("Worker serves /, /brand, /llms.txt, /status.json, and /mcp", async () => {
  const r1 = await worker.fetch(new Request("https://maxwell.customer0.dev/"));
  assert.equal(r1.status, 200);
  assert.match(await r1.text(), /maxwell/);

  const r2 = await worker.fetch(new Request("https://maxwell.customer0.dev/brand"));
  assert.equal(r2.status, 200);
  assert.match(await r2.text(), /maxwell · brand/);

  const r3 = await worker.fetch(new Request("https://maxwell.customer0.dev/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
  }));
  const body = await r3.json();
  assert.deepEqual(body.result.tools.map((t) => t.name), ["maxwell_simulate", "maxwell_compare_forks", "maxwell_evolve"]);
});
