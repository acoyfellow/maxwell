import { simulate, compareForks, evolveDemon, FAULTS } from "./domain/index.js";
import { MCP_TOOLS, handleMcpCall } from "./mcp.js";

// Geometric Maxwell's Demon mark: two chambers divided by a central aperture gate
const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect x="4" y="4" width="56" height="56" rx="14" fill="#0a0a0a"/>
  <rect x="12" y="14" width="40" height="36" rx="5" stroke="#38bdf8" stroke-width="2.5"/>
  <line x1="32" y1="14" x2="32" y2="26" stroke="#38bdf8" stroke-width="2.5"/>
  <line x1="32" y1="38" x2="32" y2="50" stroke="#38bdf8" stroke-width="2.5"/>
  <circle cx="22" cy="26" r="3" fill="#f5f3ef"/>
  <circle cx="21" cy="39" r="2.2" fill="#737373"/>
  <circle cx="42" cy="32" r="3.5" fill="#38bdf8"/>
</svg>`;

const LLMS_TXT = `# maxwell
> Counterfactual physics testbench for evolving and stress-testing sub-1 KB System 0 neural gatekeepers before touching real hardware or live traffic.

Site: https://maxwell.customer0.dev
Brand: https://maxwell.customer0.dev/brand
Repo: https://github.com/acoyfellow/maxwell

## MCP Endpoint
POST /mcp (JSON-RPC 2.0: initialize, tools/list, tools/call)
Tools: maxwell_simulate, maxwell_compare_forks, maxwell_evolve
`;

const STATUS_JSON = {
  schema: "maxwell.status.v1",
  updatedAt: "2026-12-19",
  physicallyCalibrated: [
    "R36S ARM64 wall AC operating point (+509 mA, 61.25 C peak SoC, 60.97 MiB peak RAM, 360/360 parity).",
    "R36S ARM64 USB trickle sag abort (+110 mA under load causing battery drop).",
    "R36S ARM64 thermal runaway abort (78.85 C > 65 C envelope)."
  ],
  simulatedOnly: [
    "Counterfactual 4-way fork replays and evolutionary weight search run inside a deterministic JS physics model — never a substitute for real physical hardware runs."
  ]
};

const SHARED_CSS = `
  :root {
    --bg: #ffffff;
    --paper: #fafafa;
    --raise: #f4f4f4;
    --ink: #0a0a0a;
    --dim: #5c5c5c;
    --faint: #8f8f8f;
    --line: #e4e4e4;
    --line-strong: #c8c8c8;
    --field: #0284c7;
    --field-tint: rgba(2, 132, 199, 0.08);
    --field-border: rgba(2, 132, 199, 0.28);
    --good: #15803d;
    --bad: #b91c1c;
    --warn: #b45309;
    --sans: "Google Sans Flex", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif;
    --mono: "Google Sans Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0a0a0a;
      --paper: #111111;
      --raise: #161616;
      --ink: #fafafa;
      --dim: #a0a0a0;
      --faint: #666666;
      --line: #262626;
      --line-strong: #3a3a3a;
      --field: #38bdf8;
      --field-tint: rgba(56, 189, 248, 0.10);
      --field-border: rgba(56, 189, 248, 0.30);
      --good: #4ade80;
      --bad: #f87171;
      --warn: #fbbf24;
    }
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.6 var(--sans); -webkit-font-smoothing: antialiased; font-variant-numeric: tabular-nums; }
  .wrap { max-width: 980px; margin: 0 auto; padding: 28px 20px 88px; }
  nav { display: flex; justify-content: space-between; align-items: center; padding-bottom: 22px; border-bottom: 1px solid var(--line); font-size: 13px; }
  .brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 600; letter-spacing: -0.02em; color: var(--ink); text-decoration: none; font-size: 15px; }
  .brand svg { width: 22px; height: 22px; display: block; }
  .links { display: flex; gap: 18px; }
  .links a { color: var(--dim); text-decoration: none; }
  .links a:hover { color: var(--ink); }
  .eyebrow { font: 500 11.5px/1 var(--mono); text-transform: uppercase; letter-spacing: 0.08em; color: var(--field); margin-bottom: 14px; }
  h1 { font-size: clamp(34px, 5.8vw, 54px); line-height: 1.04; letter-spacing: -0.035em; font-weight: 600; margin: 0 0 16px; max-width: 19ch; }
  h2 { font-size: 19px; letter-spacing: -0.02em; font-weight: 600; margin: 0 0 14px; }
  .lead { font-size: 17px; line-height: 1.55; color: var(--dim); max-width: 60ch; margin: 0 0 24px; }
  .lead strong { color: var(--ink); font-weight: 500; }
  section { padding: 34px 0; border-top: 1px solid var(--line); }
  button, select { font: 500 13px/1 var(--sans); padding: 9px 13px; border-radius: 8px; border: 1px solid var(--line-strong); background: var(--bg); color: var(--ink); cursor: pointer; }
  button:hover { border-color: var(--ink); }
  button.primary { background: var(--ink); color: var(--bg); border-color: var(--ink); }
  button.primary:hover { background: var(--field); border-color: var(--field); color: #0a0a0a; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .pill { font: 500 12px/1 var(--mono); padding: 6px 10px; border: 1px solid var(--line); border-radius: 999px; color: var(--dim); background: var(--paper); }
  .pill.accent { color: var(--field); border-color: var(--field-border); background: var(--field-tint); }
  table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
  th, td { padding: 10px 8px; border-bottom: 1px solid var(--line); text-align: left; }
  th { font: 500 11px/1 var(--mono); color: var(--dim); text-transform: uppercase; letter-spacing: 0.06em; }
  pre, code { font-family: var(--mono); font-size: 12.5px; }
  pre { margin: 0; padding: 14px; border-radius: 10px; background: var(--paper); border: 1px solid var(--line); overflow: auto; white-space: pre-wrap; }
  .good { color: var(--good); } .bad { color: var(--bad); } .warn { color: var(--warn); }
  footer { padding-top: 28px; border-top: 1px solid var(--line); font-size: 13px; color: var(--dim); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
`;

const LANDING_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">
<title>maxwell · Counterfactual physics testbench for System 0</title>
<meta name="description" content="Stress-test, fork-compare, and evolve <1 KB System 0 neural gatekeepers against real thermal, power, and spend-storm physics before touching real hardware.">
<link rel="canonical" href="https://maxwell.customer0.dev/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,300..700&family=Google+Sans+Mono:wght@400;500&display=swap">
<style>${SHARED_CSS}
  .hero { padding: 54px 0 38px; }
  .bench { border: 1px solid var(--line); border-radius: 14px; background: var(--paper); overflow: hidden; margin: 12px 0 46px; }
  .bench-bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; padding: 14px 18px; border-bottom: 1px solid var(--line); }
  .bench-body { padding: 18px; background: var(--bg); }
  .chart { width: 100%; height: 150px; border: 1px solid var(--line); border-radius: 10px; background: var(--paper); margin-bottom: 16px; display: block; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
  @media (max-width: 680px) { .kpis { grid-template-columns: repeat(2, 1fr); } }
  .kpi { padding: 10px 12px; border: 1px solid var(--line); border-radius: 9px; background: var(--paper); }
  .kpi .k { font: 11px/1 var(--mono); color: var(--dim); text-transform: uppercase; }
  .kpi .v { font: 600 17px/1.2 var(--mono); margin-top: 5px; }
</style>
</head>
<body>
<div class="wrap">
  <nav>
    <a class="brand" href="/">${MARK_SVG}<span>maxwell</span></a>
    <div class="links">
      <a href="/brand">brand</a>
      <a href="/llms.txt">llms.txt</a>
      <a href="/status.json">status.json</a>
      <a href="https://github.com/acoyfellow/maxwell">github</a>
    </div>
  </nav>

  <header class="hero">
    <div class="eyebrow">System 0 testbench · counterfactual physics · &lt; 1 KB gatekeepers</div>
    <h1>Test the demon before it touches silicon.</h1>
    <p class="lead">
      <strong>maxwell</strong> simulates calibrated thermal, power, memory, and spend-storm physics in 5 ms inside a Cloudflare Worker. Inject faults, compare 4 forks side-by-side, and evolve <strong>&lt; 1 KB SHA-256-sealed System 0 gatekeepers</strong> before deploying to ARM64 hardware, <code>coi</code>, or <code>baro</code>.
    </p>
    <div class="row">
      <span class="pill accent">6-8-4 neural gate (&lt; 1 KB)</span>
      <span class="pill">R36S-calibrated thermals</span>
      <span class="pill">4-way fork replay</span>
      <span class="pill">MCP /mcp</span>
    </div>
  </header>

  <div class="bench">
    <div class="bench-bar">
      <div class="row">
        <select id="faultSel">
          <option value="thermal_runaway">Fault: Thermal Runaway (78.85°C)</option>
          <option value="usb_trickle_sag">Fault: USB Trickle Sag (+110 mA)</option>
          <option value="spend_retry_storm">Fault: Spend &amp; Retry Storm (10×)</option>
          <option value="memory_pressure">Fault: Memory Ceiling (64 MiB)</option>
          <option value="nominal_ac">Nominal: Wall AC (+509 mA)</option>
        </select>
        <button class="primary" id="runForksBtn">Run 4-way fork compare</button>
        <button id="evolveBtn">Evolve S0 demon (12 gens)</button>
      </div>
      <span class="pill" id="metaBadge">Ready</span>
    </div>
    <div class="bench-body">
      <div class="kpis">
        <div class="kpi"><div class="k">evolved size</div><div class="v" id="kSize">—</div></div>
        <div class="kpi"><div class="k">unprotected peak</div><div class="v bad" id="kUnp">—</div></div>
        <div class="kpi"><div class="k">evolved peak</div><div class="v good" id="kEvo">—</div></div>
        <div class="kpi"><div class="k">sealed sha256</div><div class="v" id="kSha">—</div></div>
      </div>
      <svg id="chart" class="chart" viewBox="0 0 600 150" preserveAspectRatio="none"></svg>
      <table>
        <thead><tr><th>fork policy</th><th>survived</th><th>peak SoC</th><th>min bat</th><th>peak RAM</th><th>S0 served</th><th>score</th></tr></thead>
        <tbody id="forkRows"><tr><td colspan="7" style="color:var(--dim)">Click "Run 4-way fork compare" to execute live on this Worker.</td></tr></tbody>
      </table>
    </div>
  </div>

  <section>
    <h2>Calibrated from physical ARM64 runs</h2>
    <table>
      <thead><tr><th>physical anchor</th><th>measured on R36S</th></tr></thead>
      <tbody>
        <tr><td>Wall AC sustained run</td><td><strong>+509 mA</strong> · <strong>61.25 °C</strong> peak (&lt;65 °C) · <strong>60.97 MiB</strong> (&lt;64 MiB) · 360/360 parity</td></tr>
        <tr><td>USB trickle sag abort</td><td><strong>+110 mA</strong> trickle caused battery drop under load → continuous-abort fired</td></tr>
        <tr><td>Thermal runaway abort</td><td>Uncooled load hit <strong>78.85 °C</strong> → hard thermal cutoff fired</td></tr>
      </tbody>
    </table>
  </section>

  <section>
    <h2>Connect any agent (MCP)</h2>
    <pre># MCP endpoint: https://maxwell.customer0.dev/mcp
# Tools: maxwell_simulate, maxwell_compare_forks, maxwell_evolve
# Self-host: git clone https://github.com/acoyfellow/maxwell && cd maxwell && npx wrangler deploy</pre>
  </section>

  <footer>
    <span>maxwell · open source MIT · simulated physics calibrated from physical runs</span>
    <span><a href="/brand" style="color:var(--dim)">/brand</a> · <a href="/status.json" style="color:var(--dim)">status.json</a> · <a href="/llms.txt" style="color:var(--dim)">llms.txt</a></span>
  </footer>
</div>

<script>
function drawChart(unp, evo) {
  const svg = document.getElementById('chart');
  const mapY = (c) => 138 - Math.max(0, Math.min(1, (c - 30) / 55)) * 124;
  const line = (tr, stroke, dash='') => {
    const pts = tr.map((p, i) => ((i / Math.max(1, tr.length - 1)) * 580 + 10).toFixed(1) + ',' + mapY(p.socC).toFixed(1)).join(' ');
    return '<polyline fill="none" stroke="' + stroke + '" stroke-width="2.2" ' + dash + ' points="' + pts + '"/>';
  };
  const y65 = mapY(65).toFixed(1);
  svg.innerHTML =
    '<line x1="10" y1="' + y65 + '" x2="590" y2="' + y65 + '" stroke="#b91c1c" stroke-opacity="0.45" stroke-dasharray="4 4"/>' +
    '<text x="14" y="' + (Number(y65) - 4) + '" fill="#8f8f8f" font-size="10" font-family="monospace">65°C HARD THERMAL ENVELOPE</text>' +
    line(unp.trace, '#f87171', 'stroke-dasharray="5 3"') +
    line(evo.trace, '#38bdf8');
}
async function runCompare() {
  const fault = document.getElementById('faultSel').value;
  document.getElementById('metaBadge').textContent = 'Simulating…';
  const res = await fetch('/api/compare', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ fault, seed: 42 }) });
  const d = await res.json();
  document.getElementById('kSize').textContent = d.evolvedBytes + ' B';
  document.getElementById('kUnp').textContent = d.forks[0].peakSocC + '°C';
  document.getElementById('kEvo').textContent = d.forks[3].peakSocC + '°C';
  document.getElementById('kSha').textContent = d.evolvedSha256.slice(0, 10) + '…';
  document.getElementById('metaBadge').textContent = '4 forks · 0 tokens';
  drawChart(d.forks[0], d.forks[3]);
  document.getElementById('forkRows').innerHTML = d.forks.map((f) =>
    '<tr><td><code>' + f.policy + '</code></td><td class="' + (f.survived ? 'good' : 'bad') + '"><strong>' + (f.survived ? 'SURVIVED' : 'VIOLATION (' + f.violations + ')') + '</strong></td><td>' + f.peakSocC + '°C</td><td>' + f.minBatteryPct + '%</td><td>' + f.peakRamMiB + ' MiB</td><td>' + f.s0Served + '</td><td><strong>' + f.score + '</strong></td></tr>'
  ).join('');
}
document.getElementById('runForksBtn').onclick = runCompare;
document.getElementById('evolveBtn').onclick = async () => {
  document.getElementById('metaBadge').textContent = 'Evolving 12 gens…';
  const res = await fetch('/api/evolve', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ generations: 12, seed: 42 }) });
  const d = await res.json();
  document.getElementById('kSize').textContent = d.bytes + ' B';
  document.getElementById('kSha').textContent = d.sha256.slice(0, 10) + '…';
  document.getElementById('metaBadge').textContent = 'Survived ' + d.survived + ' faults · fitness ' + d.fitness;
};
runCompare();
</script>
</body></html>`;

const BRAND_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>maxwell · brand</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,300..700&family=Google+Sans+Mono:wght@400;500&display=swap">
<style>${SHARED_CSS}
  .grid2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
  .swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
  .tile { border: 1px solid var(--line); border-radius: 12px; padding: 28px; display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 12px; }
  .tile.light { background: #ffffff; color: #0a0a0a; }
  .tile.dark { background: #0a0a0a; color: #fafafa; }
  .swatch { border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: var(--paper); }
  .swatch .chip { height: 58px; }
  .swatch .meta { padding: 10px 12px; font: 12px/1.4 var(--mono); }
</style>
</head>
<body>
<div class="wrap">
  <nav>
    <a class="brand" href="/">${MARK_SVG}<span>maxwell · brand</span></a>
    <div class="links">
      <a href="/">bench</a>
      <a href="/status.json">status.json</a>
      <a href="https://github.com/acoyfellow/maxwell">github</a>
    </div>
  </nav>

  <div style="padding:48px 0 32px">
    <div class="eyebrow">design system · customer0 family</div>
    <h1>maxwell brand.</h1>
    <p class="lead">Neutral obsidian and crisp paper chassis paired with one signature material accent: <strong>Field Cyan</strong> — the aperture between hot and cold chambers.</p>
  </div>

  <section>
    <h2>Mark</h2>
    <div class="grid2">
      <div class="tile light"><div style="width:72px;height:72px">${MARK_SVG}</div><code>on light · #ffffff</code></div>
      <div class="tile dark"><div style="width:72px;height:72px">${MARK_SVG}</div><code>on dark · #0a0a0a</code></div>
    </div>
  </section>

  <section>
    <h2>Palette tokens</h2>
    <div class="swatches">
      <div class="swatch"><div class="chip" style="background:#0a0a0a"></div><div class="meta">--bg (dark)<br>#0a0a0a</div></div>
      <div class="swatch"><div class="chip" style="background:#111111"></div><div class="meta">--paper (dark)<br>#111111</div></div>
      <div class="swatch"><div class="chip" style="background:#ffffff;border-bottom:1px solid #e4e4e4"></div><div class="meta">--bg (light)<br>#ffffff</div></div>
      <div class="swatch"><div class="chip" style="background:#fafafa;border-bottom:1px solid #e4e4e4"></div><div class="meta">--paper (light)<br>#fafafa</div></div>
      <div class="swatch"><div class="chip" style="background:#38bdf8"></div><div class="meta">--field (dark)<br>#38bdf8</div></div>
      <div class="swatch"><div class="chip" style="background:#0284c7"></div><div class="meta">--field (light)<br>#0284c7</div></div>
    </div>
  </section>

  <section>
    <h2>Typography &amp; primitives</h2>
    <p style="font-size:28px;font-weight:600;letter-spacing:-0.03em;margin:0 0 10px">Google Sans Flex · Display 600</p>
    <p style="font-family:var(--mono);color:var(--dim);margin:0 0 18px">Google Sans Mono · 61.25 °C · +509 mA · 60.97 MiB · sha256:6300a195…</p>
    <div class="row">
      <button class="primary">Primary action</button>
      <button>Secondary action</button>
      <span class="pill accent">Field badge</span>
      <span class="pill">Neutral pill</span>
    </div>
  </section>

  <footer>
    <span>maxwell · part of the customer0.dev family</span>
    <span><a href="/" style="color:var(--dim)">← back to bench</a></span>
  </footer>
</div>
</body></html>`;

function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" }
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (p === "/" && request.method === "GET") {
      return new Response(LANDING_HTML, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    if ((p === "/brand" || p === "/brand/") && request.method === "GET") {
      return new Response(BRAND_HTML, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    if (p === "/favicon.svg") {
      return new Response(MARK_SVG, { headers: { "content-type": "image/svg+xml; charset=utf-8" } });
    }
    if (p === "/llms.txt") {
      return new Response(LLMS_TXT, { headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    if (p === "/status.json") {
      return jsonRes(STATUS_JSON);
    }
    if (p === "/api/simulate" && request.method === "POST") {
      return jsonRes(simulate(await request.json()));
    }
    if (p === "/api/compare" && request.method === "POST") {
      return jsonRes(await compareForks(await request.json()));
    }
    if (p === "/api/evolve" && request.method === "POST") {
      return jsonRes(await evolveDemon(await request.json()));
    }
    if (p === "/mcp" && request.method === "POST") {
      const rpc = await request.json();
      const id = rpc.id ?? null;
      try {
        if (rpc.method === "initialize") {
          return jsonRes({ jsonrpc: "2.0", id, result: { protocolVersion: "2024-11-05", serverInfo: { name: "maxwell", version: "0.1.0" }, capabilities: { tools: {} } } });
        }
        if (rpc.method === "tools/list") {
          return jsonRes({ jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } });
        }
        if (rpc.method === "tools/call") {
          const out = await handleMcpCall(rpc.params?.name, rpc.params?.arguments || {});
          return jsonRes({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(out) }] } });
        }
        return jsonRes({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${rpc.method}` } }, 404);
      } catch (err) {
        return jsonRes({ jsonrpc: "2.0", id, error: { code: -32000, message: err.message } }, 500);
      }
    }
    return new Response("Not Found", { status: 404 });
  }
};
