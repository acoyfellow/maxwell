# maxwell

**Counterfactual physics testbench for System 0 gatekeepers.**

Open source. **You deploy it to your own Cloudflare account.** It is not a hosted service.  
Site: https://maxwell.customer0.dev · Brand: https://maxwell.customer0.dev/brand

Named after Maxwell’s Demon (1867) — the microscopic gatekeeper at the boundary between information and heat. `maxwell` simulates calibrated hardware and gateway physics (thermals, power draw, memory ceiling, retry/spend storms) in milliseconds inside a Cloudflare Worker so you can inject faults, compare 4 forks side-by-side, and evolve `< 1 KB` System 0 neural gatekeepers before deploying them to physical ARM64 hardware, `coi`, or `baro`.

> Status: experimental, 0.1. Simulated physics is calibrated from physical R36S ARM64 measurements (COI 02/03), not a substitute for physical hardware verification.

## Where maxwell fits

| System | Tool | Role |
|---|---|---|
| **S0 testbench** | **maxwell** | Fault-inject, fork-compare, and evolve `< 1 KB` S0 gatekeepers in 5 ms before deployment |
| **S0 runtime** | [**coi**](https://github.com/acoyfellow/coi) | Compile repetitive LLM calls into `< 5 KB` SHA-256-signed zero-token artifacts |
| **Zero-container tools** | [**accrete**](https://github.com/acoyfellow/accrete) | Run npm CLIs & agent scripts with 0 container-seconds |
| **Durable JS** | [**amber**](https://github.com/acoyfellow/amber) | Freeze & resume agent-written JS across hours or days |
| **Parallel grading** | [**assay**](https://github.com/acoyfellow/assay) | Airgapped candidate grading & sealed digests |

## Calibration anchors (from physical R36S hardware runs)

| Anchor | Physical measurement |
|---|---|
| Wall AC sustained parity | `+509 mA`, `61.25 °C` peak SoC (`< 65 °C`), `60.97 MiB` peak RAM (`< 64 MiB`), `100%` battery |
| USB trickle sag abort | `+110 mA` trickle caused battery drop under load → triggered continuous-abort guard |
| Thermal runaway abort | Uncooled sustained load hit `78.85 °C` → triggered hard thermal abort |

[`status.json`](status.json) lists what is physically calibrated vs. what is simulated.

## MCP tools (`https://maxwell.customer0.dev/mcp`)

- `maxwell_simulate` — run one calibrated physics episode with a chosen fault and policy
- `maxwell_compare_forks` — 4-way counterfactual fork comparison (`unprotected`, `static_rule`, `handwired_s0`, `evolved_s0`)
- `maxwell_evolve` — evolve a `< 1 KB` S0 gatekeeper over N generations and return canonical SHA-256-sealed weights

## Deploy to your account

```sh
git clone https://github.com/acoyfellow/maxwell
cd maxwell && bash proof/gate.sh
# set account_id and routes in wrangler.jsonc
npx wrangler deploy
```
