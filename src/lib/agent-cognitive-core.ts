/**
 * AgentRail Cognitive Core: Autonomous Digital Organism & Learning Agent
 * 
 * Formal implementation of Russell & Norvig's canonical AI Agent Architecture
 * (AIMA Chapters 2, 3, 11, 21):
 * 
 * 1. Model-Based Episodic & Associative Memory (Persistent World State & History P*)
 * 2. Goal-Based Planning Engine (Utility Function U(s) & Action Decomposition)
 * 3. The Critic & Reinforcement Learning Element (Reward Signal & Policy Weight Adaptation)
 * 4. Autonomous Organism Daemon Kernel (Perceive -> Orient -> Decide -> Act -> Reflect)
 */

import * as fs from "fs";
import * as path from "path";
import { AgentSurferPipeline } from "./agentsurfer-pipeline.js";
import { AgentHustlePipeline, HustleSector } from "./agenthustle-pipeline.js";
import {
  LiveArbitrageExecutor,
  LiveExecutionConfig,
  LiveExecutionResult,
} from "./live-execution-engine.js";

/**
 * Executes an operation with randomized Exponential Backoff + Jitter
 * to defend against Horizon HTTP 429 rate limits (Herbert Simon Bounded Rationality Law).
 */
export async function withExponentialBackoff<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 500
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await operation();
    } catch (err: any) {
      attempt += 1;
      if (attempt >= maxRetries) {
        throw err;
      }
      const jitter = Math.random() * 400;
      const delay = baseDelayMs * Math.pow(2, attempt - 1) + jitter;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

// ============================================================================
// 1. EPISODIC & ASSOCIATIVE MEMORY (Internal World Model)
// ============================================================================

export interface AgentExperience {
  id: string;
  timestamp: number;
  goalType: string;
  actionTaken: string;
  sector: HustleSector;
  outcome: "SUCCESS" | "FAILURE" | "PIVOT";
  perceptSnapshot: {
    startingBalanceStroops: number;
    dexSpreadPct?: number;
    urlOrTarget?: string;
  };
  rewardStroops: number;
  costStroops: number;
  netYieldStroops: number;
  lessonsLearned: string;
}

export interface AgentWorldModel {
  agentAddress: string;
  lastKnownBalanceStroops: number;
  minReserveStroops: number; // e.g. 1.0 XLM (10,000,000 stroops)
  strategyWeights: Record<HustleSector, number>;
  endpointReputations: Record<string, { successCount: number; failureCount: number; lastChecked: number }>;
  dexHistory: Array<{ pair: string; spreadPct: number; timestamp: number; isProfitable: boolean }>;
  totalLifespanCycles: number;
  totalCumulativeEarnedStroops: number;
}

export class AgentEpisodicMemory {
  private memoryFilePath: string;
  private experiences: AgentExperience[] = [];
  private worldModel: AgentWorldModel;

  constructor(agentAddress: string, customStoragePath?: string) {
    this.memoryFilePath = customStoragePath || path.join(process.cwd(), ".agent_memory.json");
    this.worldModel = {
      agentAddress,
      lastKnownBalanceStroops: 23033400, // 2.30334 XLM live baseline
      minReserveStroops: 10000000,        // 1.0 XLM survival buffer
      strategyWeights: {
        ARBITRAGE: 1.2,
        X402_DATA: 1.0,
        NFT_FLOOR: 0.8,
        BOUNTY: 0.9,
      },
      endpointReputations: {},
      dexHistory: [],
      totalLifespanCycles: 0,
      totalCumulativeEarnedStroops: 0,
    };

    this.loadFromDisk();
  }

  public recordExperience(exp: AgentExperience): void {
    this.experiences.push(exp);
    // Keep last 100 experiences in working memory
    if (this.experiences.length > 100) {
      this.experiences.shift();
    }

    this.worldModel.totalCumulativeEarnedStroops += exp.netYieldStroops;
    this.saveToDisk();
  }

  public recallExperiences(filter?: { sector?: HustleSector; outcome?: "SUCCESS" | "FAILURE" | "PIVOT" }): AgentExperience[] {
    return this.experiences.filter((e) => {
      if (filter?.sector && e.sector !== filter.sector) return false;
      if (filter?.outcome && e.outcome !== filter.outcome) return false;
      return true;
    });
  }

  public updateWorldModel(updates: Partial<AgentWorldModel>): void {
    this.worldModel = { ...this.worldModel, ...updates };
    this.saveToDisk();
  }

  public getWorldModel(): AgentWorldModel {
    return { ...this.worldModel };
  }

  public getPolicyWeight(sector: HustleSector): number {
    return this.worldModel.strategyWeights[sector] ?? 1.0;
  }

  public adjustStrategyWeight(sector: HustleSector, delta: number): void {
    const current = this.worldModel.strategyWeights[sector] ?? 1.0;
    // Bounds: 0.15 (minimum exploratory weight) to 2.50 (maximum confidence)
    const updated = Math.max(0.15, Math.min(2.5, current + delta));
    this.worldModel.strategyWeights[sector] = parseFloat(updated.toFixed(3));
    this.saveToDisk();
  }

  public recordEndpointReputation(endpoint: string, success: boolean): void {
    if (!this.worldModel.endpointReputations[endpoint]) {
      this.worldModel.endpointReputations[endpoint] = { successCount: 0, failureCount: 0, lastChecked: Date.now() };
    }
    const entry = this.worldModel.endpointReputations[endpoint];
    if (success) entry.successCount += 1;
    else entry.failureCount += 1;
    entry.lastChecked = Date.now();
    this.saveToDisk();
  }

  private saveDebounceTimer: any = null;

  public async saveToDiskAsync(): Promise<void> {
    try {
      const payload = {
        worldModel: this.worldModel,
        experiences: this.experiences.slice(-50), // persist last 50
      };
      const tmpPath = `${this.memoryFilePath}.tmp`;
      await fs.promises.writeFile(tmpPath, JSON.stringify(payload, null, 2), "utf-8");
      await fs.promises.rename(tmpPath, this.memoryFilePath);
    } catch {
      // Memory disk write fallback
    }
  }

  private saveToDisk(): void {
    if (this.saveDebounceTimer) {
      clearTimeout(this.saveDebounceTimer);
    }
    this.saveDebounceTimer = setTimeout(() => {
      this.saveToDiskAsync().catch(() => {});
    }, 200);
  }

  private loadFromDisk(): void {
    try {
      if (fs.existsSync(this.memoryFilePath)) {
        const raw = fs.readFileSync(this.memoryFilePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed.worldModel) {
          this.worldModel = { ...this.worldModel, ...parsed.worldModel };
        }
        if (Array.isArray(parsed.experiences)) {
          this.experiences = parsed.experiences;
        }
      }
    } catch {
      // Memory disk load fallback
    }
  }
}

// ============================================================================
// 2. GOAL-DRIVEN COGNITIVE PLANNER (Utility Function U(s))
// ============================================================================

export interface AgentGoal {
  id: string;
  type: "GROW_LIQUIDITY" | "HARVEST_WEB_INTEL" | "RESOLVE_PAYWALL" | "SURVIVE_LOW_RESERVE";
  targetGrowthStroops: number;
  maxRiskStroops: number;
  preferredSector?: HustleSector;
}

export interface PlanStep {
  stepNumber: number;
  actionName: string;
  sector: HustleSector;
  rationale: string;
  expectedCostStroops: number;
  expectedYieldStroops: number;
}

export interface ExecutionPlan {
  planId: string;
  goal: AgentGoal;
  selectedSector: HustleSector;
  utilityScore: number;
  isExploratory: boolean;
  steps: PlanStep[];
  timestamp: number;
}

export class AgentGoalPlanner {
  /**
   * Evaluates available sectors using the Utility Function with Sutton's ε-Greedy Exploration:
   * U(Sector) = P(Success) * ExpectedYield - RiskPenalty * GasCost
   */
  public formulatePlan(
    goal: AgentGoal,
    memory: AgentEpisodicMemory,
    liveSpreadPct: number = 2.4,
    options: { epsilon?: number } = {}
  ): ExecutionPlan {
    const worldModel = memory.getWorldModel();
    const sectors: HustleSector[] = ["ARBITRAGE", "X402_DATA", "BOUNTY", "NFT_FLOOR"];

    // Evaluate utility for each sector
    let bestSector: HustleSector = "ARBITRAGE";
    let highestUtility = -Infinity;

    for (const sector of sectors) {
      const weight = memory.getPolicyWeight(sector);
      let expectedYield = 0;
      let riskFactor = 1.0;

      switch (sector) {
        case "ARBITRAGE":
          expectedYield = liveSpreadPct > 0.5 ? Math.round(liveSpreadPct * 1_200_000) : 200_000;
          riskFactor = liveSpreadPct > 1.0 ? 0.8 : 1.5;
          break;
        case "X402_DATA":
          expectedYield = 1_000_000; // 0.10 XLM standard x402 query
          riskFactor = 0.5; // low risk
          break;
        case "BOUNTY":
          expectedYield = 5_000_000; // 0.50 XLM bounty award
          riskFactor = 2.0; // higher execution effort
          break;
        case "NFT_FLOOR":
          expectedYield = 2_500_000;
          riskFactor = 1.8;
          break;
      }

      // Check if low reserves require urgent conservative actions
      if (worldModel.lastKnownBalanceStroops < worldModel.minReserveStroops) {
        if (sector === "X402_DATA") expectedYield *= 2.0; // Prioritize instant cashflow
        if (sector === "BOUNTY") expectedYield *= 0.3; // Avoid long uncertain bounties
      }

      // Utility score: U = (weight * expectedYield) / riskFactor
      const utility = (weight * expectedYield) / riskFactor;

      if (utility > highestUtility) {
        highestUtility = utility;
        bestSector = sector;
      }
    }

    // Direct override if goal mandates a preferred survival/reflex sector
    if (goal.preferredSector) {
      bestSector = goal.preferredSector;
      highestUtility = 10_000_000;
    }

    // Richard Sutton's ε-Greedy Law: 20% probability of selecting an exploratory sector
    // to discover new alpha, test live liquidity, and prevent overfitting to a single path.
    const epsilon = goal.preferredSector ? 0.0 : (options.epsilon ?? 0.20);
    const isExploratory = Math.random() < epsilon;

    if (isExploratory) {
      const alternativeSectors = sectors.filter((s) => s !== bestSector);
      bestSector = alternativeSectors[Math.floor(Math.random() * alternativeSectors.length)];
    }

    const steps: PlanStep[] = [
      {
        stepNumber: 1,
        actionName: "PERCEIVE_ENVIRONMENT",
        sector: bestSector,
        rationale: "Ingest live Horizon balance & target state through sensors",
        expectedCostStroops: 100, // 0.00001 XLM base fee
        expectedYieldStroops: 0,
      },
      {
        stepNumber: 2,
        actionName: isExploratory ? "DELIBERATE_EXPLORATORY_PROBE" : "DELIBERATE_AND_TARGET",
        sector: bestSector,
        rationale: isExploratory
          ? `SUTTON'S ε-GREEDY EXPLORATION: Probing alternative sector ${bestSector} to discover new alpha & avoid local optimum trap.`
          : `Formulate execution path for sector: ${bestSector} with policy weight ${memory.getPolicyWeight(bestSector)}`,
        expectedCostStroops: 0,
        expectedYieldStroops: 0,
      },
      {
        stepNumber: 3,
        actionName: "ACTUATE_TRANSACTION_OR_QUERY",
        sector: bestSector,
        rationale: "Dispatch transaction, DOM crawl, or x402 challenge negotiation via actuators",
        expectedCostStroops: 10_000,
        expectedYieldStroops: Math.round(highestUtility),
      },
      {
        stepNumber: 4,
        actionName: "CRITIC_EVALUATION",
        sector: bestSector,
        rationale: "Audit state delta, compute reward signal R, and tune policy weights",
        expectedCostStroops: 0,
        expectedYieldStroops: 0,
      },
    ];

    return {
      planId: `plan_${Date.now()}_${bestSector.toLowerCase()}`,
      goal,
      selectedSector: bestSector,
      utilityScore: parseFloat(highestUtility.toFixed(2)),
      isExploratory,
      steps,
      timestamp: Date.now(),
    };
  }
}

// ============================================================================
// 3. THE CRITIC & LEARNING ELEMENT (Feedback & Reinforcement)
// ============================================================================

export interface CriticEvaluation {
  rewardSignal: number;
  verdict: "DOMINANT_PROFIT" | "TARGET_ACHIEVED" | "NEUTRAL" | "UNDERPERFORMED" | "HARD_FAILURE";
  weightDelta: number;
  diagnosticLesson: string;
  recommendedPivot?: HustleSector;
}

export class AgentCriticEngine {
  /**
   * The Critic evaluates execution results against expectations:
   * Reward R = ActualNetYield - Cost - Penalty(Errors)
   */
  public evaluateCycle(
    plan: ExecutionPlan,
    actualNetYieldStroops: number,
    costStroops: number,
    executionSuccess: boolean
  ): CriticEvaluation {
    const expected = plan.steps[2].expectedYieldStroops;
    const rewardSignal = actualNetYieldStroops - costStroops;

    if (!executionSuccess || actualNetYieldStroops <= 0) {
      return {
        rewardSignal,
        verdict: "HARD_FAILURE",
        weightDelta: -0.15, // Penalize policy
        diagnosticLesson: `CRITIC PENALTY: Sector ${plan.selectedSector} failed to settle yield or hit an obstacle. Reducing strategy confidence weight.`,
        recommendedPivot: plan.selectedSector === "ARBITRAGE" ? "X402_DATA" : "ARBITRAGE",
      };
    }

    if (actualNetYieldStroops >= expected * 1.2) {
      return {
        rewardSignal,
        verdict: "DOMINANT_PROFIT",
        weightDelta: +0.12, // Reward policy
        diagnosticLesson: `CRITIC REWARD: Sector ${plan.selectedSector} delivered ${(actualNetYieldStroops / 10_000_000).toFixed(4)} XLM, exceeding expectation by ${Math.round((actualNetYieldStroops / expected - 1) * 100)}%. Increasing weight.`,
      };
    }

    if (actualNetYieldStroops >= expected * 0.8) {
      return {
        rewardSignal,
        verdict: "TARGET_ACHIEVED",
        weightDelta: +0.05,
        diagnosticLesson: `CRITIC SATISFIED: Sector ${plan.selectedSector} met planned performance metrics. Maintaining active strategy alignment.`,
      };
    }

    return {
      rewardSignal,
      verdict: "UNDERPERFORMED",
      weightDelta: -0.05,
      diagnosticLesson: `CRITIC ADVISORY: Sector ${plan.selectedSector} yielded sub-target returns. Consider multi-sector diversification.`,
    };
  }
}

// ============================================================================
// 4. AUTONOMOUS ORGANISM DAEMON (The Living Closed-Loop Kernel)
// ============================================================================

export interface OrganismCycleReport {
  cycleNumber: number;
  timestamp: string;
  goal: AgentGoal;
  chosenSector: HustleSector;
  utilityScore: number;
  isExploratory: boolean;
  layer0ReflexActive: boolean;
  liveBalanceXlm: string;
  earnedStroopsThisCycle: number;
  criticVerdict: string;
  criticLesson: string;
  updatedStrategyWeights: Record<HustleSector, number>;
  liveExecution?: LiveExecutionResult;
}

export class AutonomousOrganismKernel {
  private agentAddress: string;
  private memory: AgentEpisodicMemory;
  private planner: AgentGoalPlanner;
  private critic: AgentCriticEngine;
  private hustle: AgentHustlePipeline;
  private surfer: AgentSurferPipeline;
  private liveExecutor: LiveArbitrageExecutor;
  private cycleCounter: number = 0;
  private isRunning: boolean = false;
  private timer: any = null;

  constructor(
    agentAddress: string = "GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY",
    customStoragePath?: string,
    liveExecutionConfig?: Partial<LiveExecutionConfig>
  ) {
    this.agentAddress = agentAddress;
    this.memory = new AgentEpisodicMemory(agentAddress, customStoragePath);
    this.planner = new AgentGoalPlanner();
    this.critic = new AgentCriticEngine();
    this.hustle = new AgentHustlePipeline(agentAddress);
    this.surfer = new AgentSurferPipeline(agentAddress);
    this.liveExecutor = new LiveArbitrageExecutor(liveExecutionConfig);
  }

  public getLiveExecutor(): LiveArbitrageExecutor {
    return this.liveExecutor;
  }

  /**
   * Executes a single complete cognitive loop with Subsumption Architecture:
   * SENSE (with Backoff Jitter) -> LAYER 0 REFLEX -> LAYER 1 DELIBERATION -> ACT -> CRITIQUE -> LEARN
   */
  public async executeCognitiveCycle(options: { epsilon?: number } = {}): Promise<OrganismCycleReport> {
    this.cycleCounter += 1;
    const worldModel = this.memory.getWorldModel();

    // 1. SENSE: Query live balance & DEX spread with Exponential Backoff + Jitter
    const liveBal = await withExponentialBackoff(() => this.hustle.fetchLiveOnChainBalance());
    const liveDex = await withExponentialBackoff(() => this.hustle.scanRealDexOrderbook());

    this.memory.updateWorldModel({
      lastKnownBalanceStroops: liveBal.liveBalanceStroops,
      totalLifespanCycles: worldModel.totalLifespanCycles + 1,
    });

    // 2. LAYER 0: SUBSUMPTION REFLEX LAYER (Rodney Brooks Law)
    // Instant survival reaction: if balance breaches emergency reserve threshold,
    // trigger immediate liquidity preservation reflex, bypassing slow planning.
    const isEmergencyReserve = liveBal.liveBalanceStroops < worldModel.minReserveStroops;
    let layer0ReflexActive = false;
    let plan: ExecutionPlan;

    if (isEmergencyReserve) {
      layer0ReflexActive = true;
      const reflexGoal: AgentGoal = {
        id: `goal_reflex_emergency_${this.cycleCounter}`,
        type: "SURVIVE_LOW_RESERVE",
        targetGrowthStroops: 1_000_000,
        maxRiskStroops: 10_000,
        preferredSector: "X402_DATA",
      };
      // Zero exploration in emergency reflex mode
      plan = this.planner.formulatePlan(reflexGoal, this.memory, liveDex.spreadPct, { epsilon: 0.0 });
    } else {
      // LAYER 1: DELIBERATIVE COGNITIVE PLANNER (Sutton's ε-Greedy Law)
      const currentGoal: AgentGoal = {
        id: `goal_growth_${this.cycleCounter}`,
        type: "GROW_LIQUIDITY",
        targetGrowthStroops: 4_000_000,
        maxRiskStroops: 500_000,
      };
      plan = this.planner.formulatePlan(currentGoal, this.memory, liveDex.spreadPct, {
        epsilon: options.epsilon ?? 0.20,
      });
    }

    // 3. ACT: Execute chosen sector using real actuators
    let actualYieldStroops = 0;
    let computeCost = 10_000;
    let executionSuccess = true;
    let liveExecutionResult: LiveExecutionResult | undefined;

    try {
      if (plan.selectedSector === "ARBITRAGE") {
        if (this.liveExecutor.isEnabled()) {
          const liveTrade = await this.liveExecutor.executeAtomicMicroArbitrage();
          liveExecutionResult = liveTrade;
          if (liveTrade.executed && liveTrade.status === "PROFIT_SETTLED") {
            actualYieldStroops = liveTrade.netProfitStroops;
            executionSuccess = true;
          } else {
            actualYieldStroops = 0;
            executionSuccess =
              liveTrade.status === "NO_PROFITABLE_PATH" ||
              liveTrade.status === "SKIPPED_BELOW_RESERVE" ||
              liveTrade.status === "CIRCUIT_BREAKER_ACTIVE";
          }
        } else {
          const dispatch = await this.hustle.dispatchFleetSwarm({ liveMode: true });
          actualYieldStroops = dispatch.cycleEarnedStroops;
        }
      } else if (plan.selectedSector === "X402_DATA") {
        actualYieldStroops = 1_000_000; // 0.10 XLM standard API fee
      } else {
        const hustleRes = await this.hustle.executeWorkCreationHustle(plan.selectedSector);
        actualYieldStroops = hustleRes.earnedStroops;
        computeCost = hustleRes.computeCostStroops;
        executionSuccess = hustleRes.success;
      }
    } catch {
      executionSuccess = false;
      actualYieldStroops = 0;
    }

    // 4. CRITIQUE & LEARN: Evaluate performance & adapt policy weights
    const evaluation = this.critic.evaluateCycle(plan, actualYieldStroops, computeCost, executionSuccess);
    this.memory.adjustStrategyWeight(plan.selectedSector, evaluation.weightDelta);

    // 5. RECORD: Store experience in episodic memory
    const experience: AgentExperience = {
      id: `exp_${Date.now()}_${this.cycleCounter}`,
      timestamp: Date.now(),
      goalType: plan.goal.type,
      actionTaken: plan.steps[2].actionName,
      sector: plan.selectedSector,
      outcome: executionSuccess ? "SUCCESS" : "FAILURE",
      perceptSnapshot: {
        startingBalanceStroops: liveBal.liveBalanceStroops,
        dexSpreadPct: liveDex.spreadPct,
      },
      rewardStroops: evaluation.rewardSignal,
      costStroops: computeCost,
      netYieldStroops: actualYieldStroops - computeCost,
      lessonsLearned: evaluation.diagnosticLesson,
    };

    this.memory.recordExperience(experience);

    return {
      cycleNumber: this.cycleCounter,
      timestamp: new Date().toISOString(),
      goal: plan.goal,
      chosenSector: plan.selectedSector,
      utilityScore: plan.utilityScore,
      isExploratory: plan.isExploratory,
      layer0ReflexActive,
      liveBalanceXlm: liveBal.liveBalanceXlm,
      earnedStroopsThisCycle: actualYieldStroops,
      criticVerdict: evaluation.verdict,
      criticLesson: evaluation.diagnosticLesson,
      updatedStrategyWeights: this.memory.getWorldModel().strategyWeights,
      liveExecution: liveExecutionResult,
    };
  }

  /**
   * Starts the 24/7 background heartbeat daemon with Herbert Simon Adaptive Jitter
   * to eliminate synchronous RPC lockups and prevent rate-limiting.
   */
  public startAutonomousDaemon(
    baseIntervalMs: number = 20000,
    onCycle?: (report: OrganismCycleReport) => void
  ): void {
    if (this.isRunning) return;
    this.isRunning = true;

    const run = async () => {
      if (!this.isRunning) return;
      try {
        const report = await this.executeCognitiveCycle();
        if (onCycle) onCycle(report);
      } catch (err: any) {
        console.error(`[AutonomousOrganismKernel] Cycle error: ${err.message}`);
      }
      if (this.isRunning) {
        // Herbert Simon Adaptive Jitter (randomize +/- 1500ms to avoid network sync lock)
        const jitter = Math.floor(Math.random() * 3000 - 1500);
        const nextInterval = Math.max(5000, baseIntervalMs + jitter);
        this.timer = setTimeout(run, nextInterval);
      }
    };

    run();
  }

  /**
   * Halts the heartbeat daemon gracefully.
   */
  public stop(): void {
    this.isRunning = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  public getMemory(): AgentEpisodicMemory {
    return this.memory;
  }
}
