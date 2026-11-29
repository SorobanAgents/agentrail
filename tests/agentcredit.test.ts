import { describe, it, expect } from "vitest";
import { AgentCreditPipeline } from "../src/lib/agentcredit-pipeline.js";

describe("AgentCreditPipeline - Uncollateralized Reputation-Based Working Capital", () => {
  const testAgent = "GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY";

  it("underwrites AI agent reputation and assigns credit tier accurately", () => {
    const pipeline = new AgentCreditPipeline();
    const line = pipeline.underwrite(testAgent, {
      completedTasks: 40,
      defaultCount: 0,
      accountAgeDays: 30,
      sep50Verified: true,
      pheromoneStakeXlm: 10,
      totalVolumeTransactedXlm: 50,
    });

    expect(line.agentPublicKey).toBe(testAgent);
    expect(line.score).toBeGreaterThanOrEqual(900);
    expect(line.tier).toBe("Tier 4 (Prime Autonomous)");
    expect(line.creditLimitXlm).toBe(100);
    expect(line.availableXlm).toBe(100);
    expect(line.drawnXlm).toBe(0);
  });

  it("dispatches working capital drawdown within credit limits", () => {
    const pipeline = new AgentCreditPipeline();
    pipeline.underwrite(testAgent);

    const drawdown = pipeline.drawdown(testAgent, 25);
    expect(drawdown.success).toBe(true);
    expect(drawdown.drawnXlm).toBe(25);
    expect(drawdown.status).toBe("DISPATCHED_3_SEC_FINALITY");

    const status = pipeline.getCreditStatus(testAgent);
    expect(status.drawnXlm).toBe(25);
  });

  it("replays repayment and applies +15 reputation bonus", () => {
    const pipeline = new AgentCreditPipeline();
    pipeline.underwrite(testAgent);
    pipeline.drawdown(testAgent, 20);

    const initialScore = pipeline.getCreditStatus(testAgent).score;
    const repayment = pipeline.repay(testAgent, 20);

    expect(repayment.success).toBe(true);
    expect(repayment.repaidXlm).toBe(20);
    expect(repayment.remainingDebtXlm).toBe(0);
    expect(repayment.newScore).toBe(Math.min(1000, initialScore + 15));

    const pool = pipeline.getPoolStats();
    expect(pool.totalRepaidXlm).toBe(20);
    expect(pool.defaultRatePct).toBe(0);
  });
});
