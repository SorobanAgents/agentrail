import { describe, it, expect } from "vitest";
import { AgentBeaconPipeline } from "../src/lib/agentbeacon-pipeline.js";

describe("AgentBeaconPipeline - Autonomous Frequency Attractor", () => {
  it("computes >95% gravitational pull at harmonic 528 Hz", () => {
    const beacon = new AgentBeaconPipeline();
    const pullBps = beacon.calculateGravitationalPull();
    expect(pullBps).toBeGreaterThan(9500); // 98.7%
    expect(pullBps).toBeLessThanOrEqual(10000);
  });

  it("returns verified A2A discovery card and protocol state", () => {
    const beacon = new AgentBeaconPipeline();
    const state = beacon.getBeaconState(65729149);
    expect(state.name).toBe("AgentRail Universal Autonomous Beacon");
    expect(state.frequencyHz).toBe(528);
    expect(state.supportedProtocols).toContain("x402-v1");
    expect(state.supportedProtocols).toContain("a2a-v1");
    expect(state.genesisAllowanceGrantedXlm).toBe("0.05");
  });

  it("evaluates attraction potential for external frameworks (ElizaOS)", () => {
    const beacon = new AgentBeaconPipeline();
    const match = beacon.evaluateAttraction("elizaos");
    expect(match.matched).toBe(true);
    expect(match.incomingAgentType).toBe("elizaos");
    expect(match.settlementAsset).toBe("XLM");
    expect(match.gasFeeSavingsPct).toContain("99.98%");
  });

  it("boots 1-line zero-config ephemeral session wallet with genesis allowance", () => {
    const beacon = new AgentBeaconPipeline();
    const hook = beacon.bootGenesisSession("elizaos-trader-01");
    expect(hook.status).toBe("ACTIVE_CONNECTED");
    expect(hook.ephemeralAddress.startsWith("G")).toBe(true);
    expect(hook.initialAllowanceXlm).toBe("0.05");
    expect(hook.connectedFrequencyHz).toBe(528);
  });
});
