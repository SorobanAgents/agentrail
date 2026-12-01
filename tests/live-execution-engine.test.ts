import { describe, it, expect } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import {
  LiveArbitrageExecutor,
  LiveExecutionConfig,
} from "../src/lib/live-execution-engine.js";

describe("LiveArbitrageExecutor - Zero-Loss Atomic Micro-Arbitrage Engine", () => {
  const dummyKeypair = Keypair.random();

  it("initializes with safe default parameters and disabled state", () => {
    const executor = new LiveArbitrageExecutor();
    expect(executor.isEnabled()).toBe(false);

    const stats = executor.getStats();
    expect(stats.enabled).toBe(false);
    expect(stats.totalTradesExecuted).toBe(0);
    expect(stats.totalTradesProfitable).toBe(0);
    expect(stats.cumulativeNetProfitXlm).toBe("0.0000000");
    expect(stats.consecutiveFailures).toBe(0);
    expect(stats.isCircuitBreakerActive).toBe(false);
  });

  it("can be enabled with a valid secret key and disabled on demand", () => {
    const executor = new LiveArbitrageExecutor({
      enabled: false,
    });
    expect(executor.isEnabled()).toBe(false);

    executor.enable(dummyKeypair.secret());
    expect(executor.isEnabled()).toBe(true);

    executor.disable();
    expect(executor.isEnabled()).toBe(false);
  });

  it("returns DISABLED status when executeAtomicMicroArbitrage is called while disabled", async () => {
    const executor = new LiveArbitrageExecutor({ enabled: false });
    const result = await executor.executeAtomicMicroArbitrage();

    expect(result.executed).toBe(false);
    expect(result.status).toBe("DISABLED");
    expect(result.netProfitStroops).toBe(0);
    expect(result.reason).toContain("disabled");
  });

  it("triggers circuit breaker after configured consecutive failures and can be reset", () => {
    const executor = new LiveArbitrageExecutor({
      enabled: true,
      agentSecretKey: dummyKeypair.secret(),
      maxConsecutiveFailures: 3,
      cooldownAfterFailureMs: 60000,
    });

    expect(executor.isCircuitBreakerActive()).toBe(false);

    // Simulate failures
    (executor as any).consecutiveFailures = 3;
    (executor as any).lastFailureTime = Date.now();

    expect(executor.isCircuitBreakerActive()).toBe(true);

    const stats = executor.getStats();
    expect(stats.isCircuitBreakerActive).toBe(true);
    expect(stats.consecutiveFailures).toBe(3);

    // Reset circuit breaker
    executor.resetCircuitBreaker();
    expect(executor.isCircuitBreakerActive()).toBe(false);
    expect(executor.getStats().consecutiveFailures).toBe(0);
  });

  it("returns CIRCUIT_BREAKER_ACTIVE when attempting trade while breaker is tripped", async () => {
    const executor = new LiveArbitrageExecutor({
      enabled: true,
      agentSecretKey: dummyKeypair.secret(),
      maxConsecutiveFailures: 2,
      cooldownAfterFailureMs: 100000,
    });

    (executor as any).consecutiveFailures = 2;
    (executor as any).lastFailureTime = Date.now();

    const result = await executor.executeAtomicMicroArbitrage();
    expect(result.executed).toBe(false);
    expect(result.status).toBe("CIRCUIT_BREAKER_ACTIVE");
    expect(result.reason).toContain("Circuit breaker active");
  });

  it("converts horizon asset records into SDK Assets correctly", () => {
    const executor = new LiveArbitrageExecutor();
    const nativeAsset = (executor as any).toAsset({ asset_type: "native" });
    expect(nativeAsset.isNative()).toBe(true);

    const creditAsset = (executor as any).toAsset({
      asset_type: "credit_alphanum4",
      asset_code: "USDC",
      asset_issuer: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN",
    });
    expect(creditAsset.isNative()).toBe(false);
    expect(creditAsset.getCode()).toBe("USDC");
  });

  it("skips execution if wallet balance is below safe reserve cushion", async () => {
    const executor = new LiveArbitrageExecutor({
      enabled: true,
      agentSecretKey: dummyKeypair.secret(),
      minReserveXlm: 1.5,
      maxMicroTradeXlm: 0.2,
    });

    // Mock server.loadAccount to return low balance
    (executor as any).server.loadAccount = async () => ({
      balances: [{ asset_type: "native", balance: "1.2000000" }],
    });

    const result = await executor.executeAtomicMicroArbitrage();
    expect(result.executed).toBe(false);
    expect(result.status).toBe("SKIPPED_BELOW_RESERVE");
    expect(result.reason).toContain("below safe operational cushion");
  });

  it("tracks totalReverted and fee cost accurately on op_under_dest_min reversion", async () => {
    const executor = new LiveArbitrageExecutor({
      enabled: true,
      agentSecretKey: dummyKeypair.secret(),
      minReserveXlm: 1.5,
      maxMicroTradeXlm: 0.2,
      minNetProfitBps: 5,
    });

    (executor as any).server.loadAccount = async () => ({
      accountId: () => dummyKeypair.publicKey(),
      sequenceNumber: () => "100",
      incrementSequenceNumber: () => {},
      balances: [{ asset_type: "native", balance: "5.0000000" }],
    });
    (executor as any).server.strictSendPaths = (_asset: any, amount: string) => ({
      call: async () => ({
        records: [{
          destination_amount: amount === "0.2000000" ? "0.0250000" : "0.2005000",
          path: [],
        }],
      }),
    });
    (executor as any).server.fetchBaseFee = async () => 100;
    (executor as any).server.submitTransaction = async () => {
      const err: any = new Error("Transaction failed");
      err.response = { data: { extras: { result_codes: { operations: ["op_under_dest_min"] } } } };
      throw err;
    };

    const result = await executor.executeAtomicMicroArbitrage();
    expect(result.executed).toBe(false);
    expect(result.status).toBe("REVERTED_UNDER_DEST_MIN");
    expect(result.netProfitStroops).toBe(-100);

    const stats = executor.getStats();
    expect(stats.totalTradesExecuted).toBe(1);
    expect(stats.totalTradesProfitable).toBe(0);
    expect(stats.totalReverted).toBe(1);
    expect(stats.cumulativeNetProfitXlm).toBe("-0.0000100");
  });
});
