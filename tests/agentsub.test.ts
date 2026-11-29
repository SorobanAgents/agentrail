import { describe, it, expect } from "vitest";
import { AgentSubPipeline } from "../src/lib/agentsub-pipeline.js";

describe("AgentSubPipeline - Autonomous Web3 Recurring Subscriptions", () => {
  it("initializes with 3 default subscription plans", () => {
    const pipeline = new AgentSubPipeline();
    const plans = pipeline.getPlans();
    expect(plans.length).toBe(3);
    expect(plans.map(p => p.cadence)).toContain("DAILY");
    expect(plans.map(p => p.cadence)).toContain("HOURLY");
    expect(plans.map(p => p.cadence)).toContain("MONTHLY");
  });

  it("subscribes to Fleet Swarm Pro daily tier with spend cap", () => {
    const pipeline = new AgentSubPipeline();
    const sub = pipeline.subscribe("GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY", "sub-fleet-pro-daily", "2.50");
    expect(sub.agreementId).toBe(1);
    expect(sub.isActive).toBe(true);
    expect(sub.rateXlm).toBe("0.25");
    expect(sub.spendCapXlm).toBe("2.50");
  });

  it("allows 1-click subscription cancellation by subscriber", () => {
    const pipeline = new AgentSubPipeline();
    const sub = pipeline.subscribe("GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY", "sub-fleet-pro-daily");
    const canceled = pipeline.cancel(sub.agreementId, "GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY");
    expect(canceled).toBe(true);
    expect(sub.isActive).toBe(false);
  });
});
