/**
 * AgentRail Pipeline: Autonomous Web3 Recurring Subscriptions & Auto-Debit (AgentSub)
 * 
 * Integrates AgentSub Protocol into AgentRail for continuous automated pull-payments,
 * subscription tier management, and keeper-driven recurring sweeps on Stellar Protocol 30.
 */

export type SubscriptionCadence = "HOURLY" | "DAILY" | "WEEKLY" | "MONTHLY";

export interface AgentSubPlanConfig {
  id: string;
  name: string;
  cadence: SubscriptionCadence;
  rateXlm: string;
  spendCapXlm: string;
  description: string;
}

export interface ActiveSubscriptionState {
  agreementId: number;
  planId: string;
  subscriber: string;
  merchantVault: string;
  rateXlm: string;
  cadence: SubscriptionCadence;
  spendCapXlm: string;
  totalSpentXlm: string;
  isActive: boolean;
  nextChargeTimestamp: number;
}

export class AgentSubPipeline {
  private merchantVault: string;
  private plans: AgentSubPlanConfig[] = [];
  private activeSubscriptions: Map<number, ActiveSubscriptionState> = new Map();
  private agreementSeq: number = 0;

  constructor(
    merchantVault: string = "GBHRSZLBJNR32ERCZT6PE3HJVVQGXT5KWQXGL5SVEPJXUQUDXSDBCWVE"
  ) {
    this.merchantVault = merchantVault;
    this.initDefaultPlans();
  }

  private initDefaultPlans(): void {
    this.plans = [
      {
        id: "sub-oracle-micro-hourly",
        name: "Agent Micro-Feed",
        cadence: "HOURLY",
        rateXlm: "0.01",
        spendCapXlm: "0.24",
        description: "Hourly continuous oracle and A2A ping stream",
      },
      {
        id: "sub-fleet-pro-daily",
        name: "Fleet Swarm Pro",
        cadence: "DAILY",
        rateXlm: "0.25",
        spendCapXlm: "2.50",
        description: "Daily unlimited x402 data paywalls & arbitrage signals",
      },
      {
        id: "sub-sovereign-monthly",
        name: "Sovereign Enterprise Hub",
        cadence: "MONTHLY",
        rateXlm: "5.00",
        spendCapXlm: "50.00",
        description: "Monthly dedicated Soroban Beacon slot and SEP-50 Passport",
      },
    ];
  }

  public getPlans(): AgentSubPlanConfig[] {
    return this.plans;
  }

  public subscribe(
    subscriber: string,
    planId: string,
    customSpendCap?: string
  ): ActiveSubscriptionState {
    const plan = this.plans.find((p) => p.id === planId);
    if (!plan) throw new Error(`Plan not found: ${planId}`);

    this.agreementSeq += 1;
    const intervalMs =
      plan.cadence === "HOURLY"
        ? 3600 * 1000
        : plan.cadence === "DAILY"
        ? 86400 * 1000
        : 30 * 86400 * 1000;

    const state: ActiveSubscriptionState = {
      agreementId: this.agreementSeq,
      planId: plan.id,
      subscriber,
      merchantVault: this.merchantVault,
      rateXlm: plan.rateXlm,
      cadence: plan.cadence,
      spendCapXlm: customSpendCap || plan.spendCapXlm,
      totalSpentXlm: "0.00",
      isActive: true,
      nextChargeTimestamp: Date.now() + intervalMs,
    };

    this.activeSubscriptions.set(this.agreementSeq, state);
    return state;
  }

  public cancel(agreementId: number, caller: string): boolean {
    const sub = this.activeSubscriptions.get(agreementId);
    if (!sub) throw new Error("Agreement not found");
    if (sub.subscriber !== caller && caller !== this.merchantVault) {
      throw new Error("Unauthorized caller for subscription cancellation");
    }
    sub.isActive = false;
    return true;
  }

  public sweepDueSubscriptions(): {
    chargedCount: number;
    totalSweptXlm: string;
    keeperBountyXlm: string;
  } {
    let count = 0;
    let swept = 0;

    for (const sub of this.activeSubscriptions.values()) {
      if (sub.isActive && Date.now() >= sub.nextChargeTimestamp - 60000) {
        const rate = parseFloat(sub.rateXlm);
        const currentSpent = parseFloat(sub.totalSpentXlm);
        const spendCap = parseFloat(sub.spendCapXlm);

        if (currentSpent + rate > spendCap) {
          // Spend cap ceiling reached: deactivate subscription to prevent unauthorized drain
          sub.isActive = false;
          continue;
        }

        sub.totalSpentXlm = (currentSpent + rate).toFixed(4);
        count++;
        swept += rate;

        const intervalMs =
          sub.cadence === "HOURLY"
            ? 3600 * 1000
            : sub.cadence === "DAILY"
            ? 86400 * 1000
            : 30 * 86400 * 1000;

        sub.nextChargeTimestamp = Date.now() + intervalMs;
        if (parseFloat(sub.totalSpentXlm) >= spendCap) {
          sub.isActive = false;
        }
      }
    }

    return {
      chargedCount: count,
      totalSweptXlm: swept.toFixed(4),
      keeperBountyXlm: (swept * 0.01).toFixed(4),
    };
  }
}

export const agentrailSub = new AgentSubPipeline();
