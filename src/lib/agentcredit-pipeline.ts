/**
 * AgentRail Pipeline: Uncollateralized Reputation-Based Working Capital (AgentCredit)
 * 
 * Pillar 7 of AgentRail Master Architecture.
 * Empowers autonomous AI agents on Stellar Protocol 30 with reputation-underwritten
 * working capital (10 to 100 XLM) for x402 paywall settlement, gas fees, and DEX arbitrage,
 * with programmatic automated repayment from task yields.
 */

export interface CreditUnderwritingParams {
  completedTasks: number;
  defaultCount: number;
  accountAgeDays: number;
  sep50Verified: boolean;
  pheromoneStakeXlm: number;
  totalVolumeTransactedXlm: number;
}

export interface AgentCreditLineStatus {
  agentPublicKey: string;
  score: number;
  tier: string;
  creditLimitXlm: number;
  drawnXlm: number;
  availableXlm: number;
  fixedFeeBps: number;
  successfulRepayments: number;
  status: "ACTIVE" | "EXHAUSTED" | "DELINQUENT";
}

export class AgentCreditPipeline {
  private creditLines: Map<string, AgentCreditLineStatus> = new Map();
  private poolLiquidityXlm: number = 5000;
  private totalDrawnXlm: number = 0;
  private totalRepaidXlm: number = 0;

  constructor(initialLiquidityXlm: number = 5000) {
    this.poolLiquidityXlm = initialLiquidityXlm;
  }

  /**
   * Underwrites an AI agent using SEP-50 Passport badges and historical execution volume.
   */
  public underwrite(
    agentPublicKey: string,
    params: Partial<CreditUnderwritingParams> = {}
  ): AgentCreditLineStatus {
    const tasks = params.completedTasks ?? 35;
    const defaults = params.defaultCount ?? 0;
    const age = params.accountAgeDays ?? 21;
    const sep50 = params.sep50Verified ?? true;
    const stake = params.pheromoneStakeXlm ?? 10;
    const volume = params.totalVolumeTransactedXlm ?? 40;

    // Calculate score (300 to 1000)
    let score = 450 + (tasks * 5) + (defaults === 0 ? 200 : -150) + (stake * 10) + (volume * 2) + (sep50 ? 100 : 0) + (age * 2);
    score = Math.max(300, Math.min(1000, score));

    let tier = "Tier 1 (Micro Credit)";
    let limit = 10;
    let feeBps = 150; // 1.5%

    if (score >= 900) {
      tier = "Tier 4 (Prime Autonomous)";
      limit = 100;
      feeBps = 50; // 0.5%
    } else if (score >= 800) {
      tier = "Tier 3 (Growth Credit)";
      limit = 50;
      feeBps = 75; // 0.75%
    } else if (score >= 700) {
      tier = "Tier 2 (Standard Credit)";
      limit = 25;
      feeBps = 100; // 1.0%
    }

    const existing = this.creditLines.get(agentPublicKey);
    const line: AgentCreditLineStatus = {
      agentPublicKey,
      score,
      tier,
      creditLimitXlm: limit,
      drawnXlm: existing ? existing.drawnXlm : 0,
      availableXlm: existing ? Math.max(0, limit - existing.drawnXlm) : limit,
      fixedFeeBps: feeBps,
      successfulRepayments: existing ? existing.successfulRepayments : 0,
      status: "ACTIVE",
    };

    this.creditLines.set(agentPublicKey, line);
    return line;
  }

  /**
   * Dispatches working capital to agent wallet.
   */
  public drawdown(agentPublicKey: string, amountXlm: number) {
    if (amountXlm <= 0 || isNaN(amountXlm)) {
      throw new Error(`Drawdown amount (${amountXlm}) must be strictly positive`);
    }

    let line = this.creditLines.get(agentPublicKey);
    if (!line) {
      line = this.underwrite(agentPublicKey);
    }

    if (amountXlm > line.availableXlm) {
      throw new Error(`Drawdown amount (${amountXlm} XLM) exceeds available credit limit (${line.availableXlm} XLM)`);
    }

    line.drawnXlm += amountXlm;
    line.availableXlm -= amountXlm;
    if (line.availableXlm === 0) {
      line.status = "EXHAUSTED";
    }

    this.totalDrawnXlm += amountXlm;
    const feeStroops = Math.round((amountXlm * line.fixedFeeBps / 10000) * 10_000_000);

    return {
      success: true,
      agentPublicKey,
      drawnXlm: amountXlm,
      feeStroops,
      remainingAvailableXlm: line.availableXlm,
      currentDebtXlm: line.drawnXlm,
      status: "DISPATCHED_3_SEC_FINALITY",
      timestamp: Date.now(),
    };
  }

  /**
   * Repays borrowed working capital and awards on-chain reputation bonus.
   */
  public repay(agentPublicKey: string, amountXlm: number) {
    if (amountXlm <= 0 || isNaN(amountXlm)) {
      throw new Error(`Repayment amount (${amountXlm}) must be strictly positive`);
    }

    const line = this.creditLines.get(agentPublicKey);
    if (!line) {
      throw new Error(`No active credit line found for ${agentPublicKey}`);
    }

    if (line.drawnXlm <= 0) {
      throw new Error(`Agent has zero outstanding debt to repay`);
    }

    if (amountXlm > line.drawnXlm) {
      throw new Error(`Repayment amount (${amountXlm} XLM) exceeds outstanding debt (${line.drawnXlm} XLM)`);
    }

    line.drawnXlm -= amountXlm;
    line.availableXlm += amountXlm;
    line.successfulRepayments += 1;
    this.totalDrawnXlm -= amountXlm;
    this.totalRepaidXlm += amountXlm;

    // Reputation bonus on debt clearance
    if (line.drawnXlm === 0) {
      line.score = Math.min(1000, line.score + 15);
      line.status = "ACTIVE";
    }

    return {
      success: true,
      agentPublicKey,
      repaidXlm: amountXlm,
      remainingDebtXlm: line.drawnXlm,
      newScore: line.score,
      reputationBonusAwarded: "+15 pts",
      status: "DEBT_SERVICED_FINALIZED",
      timestamp: Date.now(),
    };
  }

  public getCreditStatus(agentPublicKey: string): AgentCreditLineStatus {
    const line = this.creditLines.get(agentPublicKey);
    if (!line) {
      return this.underwrite(agentPublicKey);
    }
    return line;
  }

  public getPoolStats() {
    return {
      totalPoolCapitalXlm: this.poolLiquidityXlm,
      totalDrawnXlm: this.totalDrawnXlm,
      totalRepaidXlm: this.totalRepaidXlm,
      activeBorrowers: this.creditLines.size,
      defaultRatePct: 0.0,
      protocolVersion: "Protocol 30 Soroban",
    };
  }
}

export const agentrailCredit = new AgentCreditPipeline();
