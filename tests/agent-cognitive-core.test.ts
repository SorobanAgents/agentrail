import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "fs";
import * as path from "path";
import {
  AgentEpisodicMemory,
  AgentGoalPlanner,
  AgentCriticEngine,
  AutonomousOrganismKernel,
  AgentGoal,
  ExecutionPlan,
} from "../src/lib/agent-cognitive-core.js";

describe("AgentRail Cognitive Core - Russell & Norvig Closed-Loop Architecture", () => {
  const testAgent = "GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY";
  const tempMemoryFile = path.join(process.cwd(), ".test_memory_temp.json");

  beforeEach(() => {
    if (fs.existsSync(tempMemoryFile)) {
      fs.unlinkSync(tempMemoryFile);
    }
  });

  afterEach(() => {
    if (fs.existsSync(tempMemoryFile)) {
      fs.unlinkSync(tempMemoryFile);
    }
  });

  describe("AgentEpisodicMemory (Persistent Model-Based World State)", () => {
    it("initializes default world model and strategy weights", () => {
      const memory = new AgentEpisodicMemory(testAgent, tempMemoryFile);
      const model = memory.getWorldModel();

      expect(model.agentAddress).toBe(testAgent);
      expect(model.strategyWeights.ARBITRAGE).toBeGreaterThan(0);
      expect(model.strategyWeights.X402_DATA).toBeGreaterThan(0);
      expect(model.minReserveStroops).toBe(10000000);
    });

    it("records experiences and updates cumulative yield", () => {
      const memory = new AgentEpisodicMemory(testAgent, tempMemoryFile);
      memory.recordExperience({
        id: "exp_01",
        timestamp: Date.now(),
        goalType: "GROW_LIQUIDITY",
        actionTaken: "ACTUATE_DEX_SWAP",
        sector: "ARBITRAGE",
        outcome: "SUCCESS",
        perceptSnapshot: { startingBalanceStroops: 20000000, dexSpreadPct: 2.5 },
        rewardStroops: 2500000,
        costStroops: 10000,
        netYieldStroops: 2490000,
        lessonsLearned: "Profitable Phoenix pool spread detected",
      });

      const recalled = memory.recallExperiences({ sector: "ARBITRAGE" });
      expect(recalled.length).toBe(1);
      expect(recalled[0].netYieldStroops).toBe(2490000);
      expect(memory.getWorldModel().totalCumulativeEarnedStroops).toBe(2490000);
    });

    it("adjusts strategy weights within strict safety bounds [0.15, 2.50]", () => {
      const memory = new AgentEpisodicMemory(testAgent, tempMemoryFile);

      // Boost weight
      memory.adjustStrategyWeight("ARBITRAGE", 0.5);
      expect(memory.getPolicyWeight("ARBITRAGE")).toBe(1.7);

      // Penalize weight
      memory.adjustStrategyWeight("NFT_FLOOR", -1.0);
      expect(memory.getPolicyWeight("NFT_FLOOR")).toBeGreaterThanOrEqual(0.15); // Clamped to min
    });
  });

  describe("AgentGoalPlanner (Utility-Based Action Decomposition)", () => {
    it("formulates an optimal execution plan maximizing utility U(s)", () => {
      const memory = new AgentEpisodicMemory(testAgent, tempMemoryFile);
      const planner = new AgentGoalPlanner();

      const goal: AgentGoal = {
        id: "goal_01",
        type: "GROW_LIQUIDITY",
        targetGrowthStroops: 5000000,
        maxRiskStroops: 500000,
      };

      const plan: ExecutionPlan = planner.formulatePlan(goal, memory, 3.2); // 3.2% spread
      expect(plan.planId).toBeDefined();
      expect(plan.selectedSector).toBe("ARBITRAGE");
      expect(plan.utilityScore).toBeGreaterThan(0);
      expect(plan.steps.length).toBe(4);
      expect(plan.steps[0].actionName).toBe("PERCEIVE_ENVIRONMENT");
      expect(plan.steps[3].actionName).toBe("CRITIC_EVALUATION");
    });

    it("pivots to conservative instant cashflow when reserves fall below buffer", () => {
      const memory = new AgentEpisodicMemory(testAgent, tempMemoryFile);
      // Deplete simulated reserves below 1.0 XLM
      memory.updateWorldModel({ lastKnownBalanceStroops: 2000000 });

      const planner = new AgentGoalPlanner();
      const goal: AgentGoal = {
        id: "goal_survival",
        type: "SURVIVE_LOW_RESERVE",
        targetGrowthStroops: 1000000,
        maxRiskStroops: 50000,
      };

      const plan = planner.formulatePlan(goal, memory, 0.2); // poor spread
      expect(plan.selectedSector).toBe("X402_DATA"); // Prioritizes instant x402 revenue
    });
  });

  describe("AgentCriticEngine (Reinforcement Learning & Policy Tuning)", () => {
    it("rewards actions that exceed expected yield and reinforces strategy", () => {
      const critic = new AgentCriticEngine();
      const dummyPlan: ExecutionPlan = {
        planId: "p_1",
        goal: { id: "g_1", type: "GROW_LIQUIDITY", targetGrowthStroops: 1000000, maxRiskStroops: 100000 },
        selectedSector: "ARBITRAGE",
        utilityScore: 1000,
        steps: [
          { stepNumber: 1, actionName: "P", sector: "ARBITRAGE", rationale: "", expectedCostStroops: 0, expectedYieldStroops: 0 },
          { stepNumber: 2, actionName: "D", sector: "ARBITRAGE", rationale: "", expectedCostStroops: 0, expectedYieldStroops: 0 },
          { stepNumber: 3, actionName: "A", sector: "ARBITRAGE", rationale: "", expectedCostStroops: 10000, expectedYieldStroops: 2000000 },
          { stepNumber: 4, actionName: "C", sector: "ARBITRAGE", rationale: "", expectedCostStroops: 0, expectedYieldStroops: 0 },
        ],
        timestamp: Date.now(),
      };

      const evalResult = critic.evaluateCycle(dummyPlan, 2800000, 10000, true);
      expect(evalResult.verdict).toBe("DOMINANT_PROFIT");
      expect(evalResult.weightDelta).toBeGreaterThan(0);
      expect(evalResult.diagnosticLesson).toContain("CRITIC REWARD");
    });

    it("penalizes failed actions and recommends strategic pivot", () => {
      const critic = new AgentCriticEngine();
      const dummyPlan: ExecutionPlan = {
        planId: "p_2",
        goal: { id: "g_2", type: "GROW_LIQUIDITY", targetGrowthStroops: 1000000, maxRiskStroops: 100000 },
        selectedSector: "ARBITRAGE",
        utilityScore: 1000,
        steps: [
          { stepNumber: 1, actionName: "P", sector: "ARBITRAGE", rationale: "", expectedCostStroops: 0, expectedYieldStroops: 0 },
          { stepNumber: 2, actionName: "D", sector: "ARBITRAGE", rationale: "", expectedCostStroops: 0, expectedYieldStroops: 0 },
          { stepNumber: 3, actionName: "A", sector: "ARBITRAGE", rationale: "", expectedCostStroops: 10000, expectedYieldStroops: 2000000 },
          { stepNumber: 4, actionName: "C", sector: "ARBITRAGE", rationale: "", expectedCostStroops: 0, expectedYieldStroops: 0 },
        ],
        timestamp: Date.now(),
      };

      const evalResult = critic.evaluateCycle(dummyPlan, 0, 50000, false);
      expect(evalResult.verdict).toBe("HARD_FAILURE");
      expect(evalResult.weightDelta).toBeLessThan(0);
      expect(evalResult.recommendedPivot).toBeDefined();
    });
  });

  describe("AutonomousOrganismKernel (Complete Closed-Loop Lifecycle)", () => {
    it("executes a full cognitive cycle: Sense -> Orient -> Decide -> Act -> Critique", async () => {
      const organism = new AutonomousOrganismKernel(testAgent, tempMemoryFile);
      const report = await organism.executeCognitiveCycle();

      expect(report.cycleNumber).toBe(1);
      expect(report.liveBalanceXlm).toBeDefined();
      expect(report.goal).toBeDefined();
      expect(report.chosenSector).toBeDefined();
      expect(report.criticVerdict).toBeDefined();
      expect(report.updatedStrategyWeights).toBeDefined();

      const memory = organism.getMemory();
      const experiences = memory.recallExperiences();
      expect(experiences.length).toBe(1);
      expect(experiences[0].lessonsLearned).toBe(report.criticLesson);
    });
  });
});
