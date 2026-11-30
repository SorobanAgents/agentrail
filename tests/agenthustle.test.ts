import { describe, it, expect, vi } from "vitest";
import { AgentHustlePipeline } from "../src/lib/agenthustle-pipeline.js";

describe("AgentHustlePipeline - Real DEX Arbitrage & Fleet Coordination", () => {
  const testAgent = "GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY";

  it("initializes fleet of 24 worker agents across all 4 sectors", () => {
    const hustle = new AgentHustlePipeline(testAgent);
    const fleetState = hustle.getFleetState();
    expect(fleetState.totalWorkers).toBe(24);
    expect(fleetState.commanderAddress).toBe(testAgent);
    expect(fleetState.activeWorkers.length).toBe(24);
  });

  it("audits 30-minute velocity and diagnoses stagnation when growth is zero", () => {
    const hustle = new AgentHustlePipeline(testAgent, 40_000_000);
    hustle.setBaselineBalance(100_000_000);

    // Stagnant balance
    const audit = hustle.audit30MinVelocity(100_000_000);
    expect(audit.isGrowing).toBe(false);
    expect(audit.isTargetMet).toBe(false);
    expect(audit.diagnosticKyunNahiBadhRaha).toContain("CRITICAL STAGNATION");
    expect(audit.remedialFleetOrder).toContain("EMERGENCY RE-DEPLOYMENT");
  });

  it("dispatches deterministic fleet swarm for offline baseline execution", async () => {
    const hustle = new AgentHustlePipeline(testAgent);
    const result = await hustle.dispatchFleetSwarm();
    expect(result.activeWorkersCount).toBe(24);
    expect(result.cycleEarnedStroops).toBeGreaterThan(0);
    expect(result.isLiveVerified).toBe(false);
  });

  it("scans real DEX orderbook and computes real spread", async () => {
    const hustle = new AgentHustlePipeline(testAgent);
    const scan = await hustle.scanRealDexOrderbook();
    expect(scan.liquidityPool).toContain("Stellar-DEX");
    expect(scan.spreadPct).toBeDefined();
    expect(typeof scan.isProfitable).toBe("boolean");
  });

  it("dispatches live-mode fleet swarm with verified on-chain metrics", async () => {
    const hustle = new AgentHustlePipeline(testAgent);
    const liveDispatch = await hustle.dispatchFleetSwarm({ liveMode: true });
    expect(liveDispatch.activeWorkersCount).toBe(24);
    expect(liveDispatch.isLiveVerified).toBe(true);
    expect(liveDispatch.realSpreadPct).toBeDefined();
  });

  it("fetches real live on-chain balance without throwing errors", async () => {
    const hustle = new AgentHustlePipeline(testAgent);
    const balance = await hustle.fetchLiveOnChainBalance();
    expect(balance.accountId).toBe(testAgent);
    expect(typeof balance.liveBalanceStroops).toBe("number");
    expect(typeof balance.liveBalanceXlm).toBe("string");
  });
});
