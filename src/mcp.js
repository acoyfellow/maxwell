import { simulate, compareForks, evolveDemon, FAULTS } from "./domain/index.js";

export const MCP_TOOLS = [
  {
    name: "maxwell_simulate",
    description: "Run one R36S-calibrated counterfactual physics episode (thermal, power, RAM, spend storm) with a chosen fault and gatekeeper policy.",
    inputSchema: {
      type: "object",
      properties: {
        fault: { type: "string", enum: Object.keys(FAULTS) },
        policy: { type: "string", enum: ["unprotected", "static_rule", "handwired_s0"] },
        steps: { type: "number" },
        seed: { type: "number" }
      }
    }
  },
  {
    name: "maxwell_compare_forks",
    description: "Run a 4-way counterfactual fork comparison (unprotected, static_rule, handwired_s0, evolved_s0) under a fault scenario.",
    inputSchema: {
      type: "object",
      properties: {
        fault: { type: "string", enum: Object.keys(FAULTS) },
        seed: { type: "number" }
      }
    }
  },
  {
    name: "maxwell_evolve",
    description: "Evolve a <1 KB System 0 neural gatekeeper across fault scenarios and return canonical SHA-256-sealed weights.",
    inputSchema: {
      type: "object",
      properties: {
        generations: { type: "number" },
        seed: { type: "number" }
      }
    }
  }
];

export async function handleMcpCall(name, args = {}) {
  if (name === "maxwell_simulate") return simulate(args);
  if (name === "maxwell_compare_forks") return await compareForks(args);
  if (name === "maxwell_evolve") return await evolveDemon(args);
  throw new Error(`Unknown MCP tool: ${name}`);
}
