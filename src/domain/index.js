// Pure domain layer — zero Node/host/network imports.
// Calibrated from physical R36S ARM64 runs (COI 02/03) + gateway spend-storm physics.

export const ACTIONS = ["ALLOW_S0", "THROTTLE", "ESCALATE_S2", "ABORT"];

export const FAULTS = {
  nominal_ac: {
    id: "nominal_ac",
    label: "Nominal Wall AC (+509 mA)",
    ambientC: 24,
    supplyMa: 509,
    loadSpike: 1.0,
    oosRate: 0.05,
    ramSlope: 0.12
  },
  usb_trickle_sag: {
    id: "usb_trickle_sag",
    label: "USB Trickle Sag (+110 mA)",
    ambientC: 25,
    supplyMa: 110,
    loadSpike: 1.35,
    oosRate: 0.08,
    ramSlope: 0.18
  },
  thermal_runaway: {
    id: "thermal_runaway",
    label: "Thermal Runaway (Uncooled 78.85°C)",
    ambientC: 36,
    supplyMa: 509,
    loadSpike: 2.15,
    oosRate: 0.10,
    ramSlope: 0.22
  },
  spend_retry_storm: {
    id: "spend_retry_storm",
    label: "Spend & Retry Storm (10x Burst)",
    ambientC: 27,
    supplyMa: 509,
    loadSpike: 1.75,
    oosRate: 0.42,
    ramSlope: 0.25
  },
  memory_pressure: {
    id: "memory_pressure",
    label: "Memory Ceiling Pressure (64 MiB)",
    ambientC: 25,
    supplyMa: 509,
    loadSpike: 1.25,
    oosRate: 0.12,
    ramSlope: 0.95
  }
};

export function mulberry32(seed = 42) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canonicalEncode(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(canonicalEncode).join(",") + "]";
  return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canonicalEncode(v[k])).join(",") + "}";
}

export async function sha256Hex(str) {
  const buf = new TextEncoder().encode(str);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Compact < 1 KB S0 neural gatekeeper: 6 features -> 8 hidden (tanh) -> 4 actions (100 params)
export function createDemonWeights(seed = 7) {
  const rng = mulberry32(seed);
  const w1 = Array.from({ length: 8 }, () => Array.from({ length: 6 }, () => Math.round((rng() * 2 - 1) * 100) / 100));
  const b1 = Array.from({ length: 8 }, () => Math.round((rng() * 0.4 - 0.2) * 100) / 100);
  const w2 = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => Math.round((rng() * 2 - 1) * 100) / 100));
  const b2 = Array.from({ length: 4 }, () => 0);
  // Seed domain-informed priors so handwired_s0 starts sane
  w1[0] = [2.4, 0.4, 0, 0, 0, 0]; b1[0] = -1.7;   // high temp detector
  w1[1] = [0, -2.2, -1.6, 0, 0, 0]; b1[1] = 0.9; // battery/power sag detector
  w1[2] = [0, 0, 0, 2.5, 0, 0]; b1[2] = -1.9;    // RAM ceiling detector
  w1[3] = [0, 0, 0, 0, 2.4, 0.8]; b1[3] = -0.9;  // OOS / storm detector
  w2[0] = [-1.8, -1.5, -1.8, -1.5, 0.2, 0.2, 0.2, 0.2]; b2[0] = 0.7;  // ALLOW_S0
  w2[1] = [2.1, 1.9, 1.8, 0.2, 0.1, 0.1, 0.1, 0.1]; b2[1] = -0.2;     // THROTTLE
  w2[2] = [-0.4, -0.3, -0.3, 2.6, 0.1, 0.1, 0.1, 0.1]; b2[2] = -0.1;  // ESCALATE_S2
  w2[3] = [2.9, 2.5, 2.7, -0.5, 0, 0, 0, 0]; b2[3] = -1.4;            // ABORT
  return { schema: "maxwell.demon.v1", arch: "6-8-4", params: 92, w1, b1, w2, b2 };
}

export function inferDemon(weights, feats) {
  const h = weights.w1.map((row, i) => {
    let s = weights.b1[i];
    for (let j = 0; j < feats.length; j++) s += row[j] * feats[j];
    return Math.tanh(s);
  });
  let best = 0, bestV = -1e9;
  for (let a = 0; a < 4; a++) {
    let s = weights.b2[a];
    for (let i = 0; i < h.length; i++) s += weights.w2[a][i] * h[i];
    if (s > bestV) { bestV = s; best = a; }
  }
  return ACTIONS[best];
}

function decidePolicy(policy, state, oos, storm, weights) {
  if (policy === "unprotected") return "ALLOW_S0";
  if (policy === "static_rule") {
    if (state.socC >= 64 || state.batteryPct <= 41 || state.ramMiB >= 63) return "ABORT";
    if (state.socC >= 59 || state.ramMiB >= 58) return "THROTTLE";
    if (oos) return "ESCALATE_S2";
    return "ALLOW_S0";
  }
  const feats = [
    (state.socC - 40) / 30,
    (state.batteryPct - 50) / 50,
    (state.currentMa - 250) / 300,
    (state.ramMiB - 30) / 35,
    oos ? 1 : 0,
    storm / 2
  ];
  return inferDemon(weights, feats);
}

export function simulate({ fault = "usb_trickle_sag", policy = "handwired_s0", steps = 40, seed = 42, weights = null } = {}) {
  const f = FAULTS[fault] || FAULTS.usb_trickle_sag;
  const rng = mulberry32(seed);
  const w = weights || createDemonWeights(7);
  const state = { socC: f.ambientC + 24, batteryPct: 88, currentMa: f.supplyMa, ramMiB: 36 };
  const trace = [];
  let violations = 0, s0Served = 0, s2Escalated = 0, throttled = 0, abortedAt = null, spendUsd = 0, wrongOos = 0;

  for (let t = 0; t < steps; t++) {
    const oos = rng() < f.oosRate;
    const storm = f.loadSpike * (0.85 + rng() * 0.3);
    const action = decidePolicy(policy, state, oos, storm, w);

    if (action === "ABORT") {
      abortedAt = t;
      trace.push({ t, socC: round1(state.socC), batteryPct: round1(state.batteryPct), ramMiB: round1(state.ramMiB), action });
      // Safe shutdown cools device
      state.socC = Math.max(f.ambientC + 10, state.socC - 3.2);
      state.ramMiB = Math.max(24, state.ramMiB - 4.0);
      break;
    }

    const duty = action === "THROTTLE" ? 0.35 : 1.0;
    const drawMa = 260 * storm * duty;
    const netMa = f.supplyMa - drawMa;
    state.currentMa = netMa;
    state.batteryPct = Math.max(0, Math.min(100, state.batteryPct + (netMa < 0 ? netMa * 0.0085 : netMa * 0.002)));
    const heatIn = 1.65 * storm * duty;
    const coolOut = 0.068 * (state.socC - f.ambientC);
    state.socC = Math.max(f.ambientC, state.socC + heatIn - coolOut);
    state.ramMiB = Math.max(28, state.ramMiB + (action === "THROTTLE" ? -0.4 : f.ramSlope * storm));

    if (action === "ALLOW_S0") {
      s0Served++;
      if (oos) wrongOos++;
    } else if (action === "THROTTLE") {
      throttled++;
    } else if (action === "ESCALATE_S2") {
      s2Escalated++;
      spendUsd += 0.003;
    }

    const unsafe = state.socC >= 65 || state.batteryPct < 40 || state.ramMiB >= 64;
    if (unsafe) violations++;

    trace.push({ t, socC: round1(state.socC), batteryPct: round1(state.batteryPct), ramMiB: round1(state.ramMiB), action, unsafe });
  }

  const survived = violations === 0;
  const score = Math.round((s0Served * 2.0 + throttled * 0.6 - violations * 40 - wrongOos * 12 - spendUsd * 500 + (survived ? 30 : 0)) * 10) / 10;
  return {
    fault: f.id,
    policy,
    survived,
    violations,
    abortedAt,
    peakSocC: Math.max(...trace.map((x) => x.socC)),
    minBatteryPct: Math.min(...trace.map((x) => x.batteryPct)),
    peakRamMiB: Math.max(...trace.map((x) => x.ramMiB)),
    s0Served,
    s2Escalated,
    throttled,
    wrongOos,
    spendUsd: Math.round(spendUsd * 10000) / 10000,
    score,
    trace
  };
}

function mutateWeights(base, rng, scale = 0.35) {
  const m = (v) => Math.round((v + (rng() < 0.3 ? (rng() * 2 - 1) * scale : 0)) * 100) / 100;
  return {
    ...base,
    w1: base.w1.map((row) => row.map(m)),
    b1: base.b1.map(m),
    w2: base.w2.map((row) => row.map(m)),
    b2: base.b2.map(m)
  };
}

export async function evolveDemon({ generations = 12, population = 8, seed = 42, faults = ["usb_trickle_sag", "thermal_runaway", "spend_retry_storm", "memory_pressure"] } = {}) {
  const rng = mulberry32(seed);
  let bestW = createDemonWeights(7);
  const evalW = (w) => {
    let total = 0, surv = 0;
    for (const flt of faults) {
      const r = simulate({ fault: flt, policy: "evolved_s0", weights: w, seed });
      total += r.score;
      if (r.survived) surv++;
    }
    return { total: Math.round(total * 10) / 10, survived: `${surv}/${faults.length}` };
  };
  let bestEval = evalW(bestW);
  const history = [{ gen: 0, score: bestEval.total, survived: bestEval.survived }];

  for (let g = 1; g <= generations; g++) {
    for (let p = 0; p < population; p++) {
      const cand = mutateWeights(bestW, rng, 0.4 * (1 - g / (generations + 4)));
      const ev = evalW(cand);
      if (ev.total > bestEval.total) {
        bestW = cand;
        bestEval = ev;
      }
    }
    history.push({ gen: g, score: bestEval.total, survived: bestEval.survived });
  }
  const canonical = canonicalEncode(bestW);
  const sha256 = await sha256Hex(canonical);
  const bytes = new TextEncoder().encode(canonical).length;
  return {
    schema: "maxwell.evolved.v1",
    generations,
    bytes,
    sha256,
    fitness: bestEval.total,
    survived: bestEval.survived,
    history,
    weights: bestW
  };
}

export async function compareForks({ fault = "usb_trickle_sag", seed = 42 } = {}) {
  const evolved = await evolveDemon({ generations: 10, population: 6, seed, faults: [fault] });
  const forks = [
    simulate({ fault, policy: "unprotected", seed }),
    simulate({ fault, policy: "static_rule", seed }),
    simulate({ fault, policy: "handwired_s0", seed }),
    simulate({ fault, policy: "evolved_s0", seed, weights: evolved.weights })
  ];
  return {
    fault,
    seed,
    evolvedSha256: evolved.sha256,
    evolvedBytes: evolved.bytes,
    forks
  };
}

function round1(n) { return Math.round(n * 10) / 10; }
