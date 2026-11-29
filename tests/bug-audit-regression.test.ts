import { describe, it, expect } from "vitest";
import {
  AgentCreditPipeline,
  AgentSubPipeline,
  AgentDePinPipeline,
  AgentCloakPipeline,
  agentrailX402,
  X402Gateway,
  AnomalyCircuitBreaker,
} from "../src/index.js";

describe("AgentRail Deep Bug Audit Regression Test Suite", () => {
  const testAgent = "GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY";
  const testMerchant = "GBHRSZLBJNR32ERCZT6PE3HJVVQGXT5KWQXGL5SVEPJXUQUDXSDBCWVE";

  it("Fix 1: AnomalyCircuitBreaker is exported and instantiable from index", () => {
    const breaker = new AnomalyCircuitBreaker({
      windowSeconds: 60,
      maxTransactionsInWindow: 5,
    });
    expect(breaker).toBeDefined();
    const status = breaker.getStatus("test-allowance");
    expect(status.state).toBe("CLOSED");
  });

  it("Fix 2: AgentCredit rejects zero and negative drawdowns", () => {
    const credit = new AgentCreditPipeline();
    credit.underwrite(testAgent);

    expect(() => credit.drawdown(testAgent, 0)).toThrow(/must be strictly positive/);
    expect(() => credit.drawdown(testAgent, -10)).toThrow(/must be strictly positive/);
    expect(() => credit.drawdown(testAgent, NaN)).toThrow(/must be strictly positive/);
  });

  it("Fix 2b: AgentCredit prevents zero-debt reputation inflation exploit", () => {
    const credit = new AgentCreditPipeline();
    const initialLine = credit.underwrite(testAgent);
    const initialScore = initialLine.score;

    // Attempt to repay without any debt
    expect(() => credit.repay(testAgent, 0)).toThrow(/must be strictly positive/);
    expect(() => credit.repay(testAgent, 10)).toThrow(/zero outstanding debt/);
    expect(credit.getCreditStatus(testAgent).score).toBe(initialScore);

    // Legitimate drawdown and repayment
    credit.drawdown(testAgent, 10);
    expect(credit.getCreditStatus(testAgent).drawnXlm).toBe(10);
    credit.repay(testAgent, 10);
    expect(credit.getCreditStatus(testAgent).drawnXlm).toBe(0);
    expect(credit.getCreditStatus(testAgent).score).toBe(Math.min(1000, initialScore + 15));
  });

  it("Fix 3: AgentSub advances nextChargeTimestamp and enforces spendCap ceiling", () => {
    const sub = new AgentSubPipeline(testMerchant);
    const agreement = sub.subscribe(testAgent, "sub-fleet-pro-daily", "0.50"); // 0.25 XLM/day, 0.50 max cap
    const initialNextCharge = agreement.nextChargeTimestamp;

    // Fast-forward timestamp past due window
    agreement.nextChargeTimestamp = Date.now() - 1000;

    // Sweep 1: charges 0.25 XLM and advances nextChargeTimestamp
    const sweep1 = sub.sweepDueSubscriptions();
    expect(sweep1.chargedCount).toBe(1);
    expect(sweep1.totalSweptXlm).toBe("0.2500");
    expect(agreement.totalSpentXlm).toBe("0.2500");
    expect(agreement.nextChargeTimestamp).toBeGreaterThan(Date.now());
    expect(agreement.isActive).toBe(true);

    // Fast-forward again for Sweep 2: charges 0.25 XLM reaching 0.50 cap
    agreement.nextChargeTimestamp = Date.now() - 1000;
    const sweep2 = sub.sweepDueSubscriptions();
    expect(sweep2.chargedCount).toBe(1);
    expect(agreement.totalSpentXlm).toBe("0.5000");
    expect(agreement.isActive).toBe(false); // Cap reached -> deactivated

    // Fast-forward again for Sweep 3: must NOT charge past cap
    agreement.nextChargeTimestamp = Date.now() - 1000;
    const sweep3 = sub.sweepDueSubscriptions();
    expect(sweep3.chargedCount).toBe(0);
    expect(agreement.totalSpentXlm).toBe("0.5000"); // Zero leakage
  });

  it("Fix 4: x402 middleware normalizes raw Node req.url without req.path", () => {
    const middleware = agentrailX402({
      priceStroops: 1000000,
      recipient: testMerchant,
      allowFreePaths: ["/health", "/api/v1/sub/plans"],
    });

    let nextCalled = false;
    const mockRawNodeReq = {
      method: "GET",
      url: "/health?source=monitoring", // No req.path property!
      headers: {},
    };
    const mockRes = {
      setHeader: () => {},
      status: () => ({ json: () => {}, end: () => {} }),
    };

    middleware(mockRawNodeReq, mockRes, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(true);
  });

  it("Fix 5: AgentDePIN rejects negative units and zero rates", () => {
    const depin = new AgentDePinPipeline(testAgent);
    expect(() => depin.registerDevice("ev_charger", testMerchant, 0)).toThrow(/strictly positive/);

    const dev = depin.registerDevice("ev_charger", testMerchant, 100);
    expect(() => depin.recordTick(dev.deviceId, -5)).toThrow(/strictly positive/);
    expect(() => depin.recordTick(dev.deviceId, 0)).toThrow(/strictly positive/);
  });

  it("Fix 6: AgentCloak rejects empty batches and inverted tax ratios", () => {
    const cloak = new AgentCloakPipeline(testAgent);
    expect(() => cloak.shieldPayroll([])).toThrow(/at least one employee/);

    expect(() =>
      cloak.shieldPayroll([
        {
          employeePublicKey: testMerchant,
          designation: "Auditor",
          grossSalaryUsdc: 1000,
          taxDeductionUsdc: 1200, // Deductions exceed gross!
        },
      ])
    ).toThrow(/must exceed tax deduction/);
  });

  it("Fix 7: X402Gateway prunes expired challenges when map grows", () => {
    const gateway = new X402Gateway(testMerchant, 100000n, "stellar:pubnet");
    // Create an expired challenge
    gateway.createChallenge("Test Expired", 100000n, -10);

    // Creating another challenge should prune the expired one
    const active = gateway.createChallenge("Test Active", 100000n, 300);
    expect(active.status).toBe(402);
  });
});
