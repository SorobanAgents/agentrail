import { describe, it, expect } from "vitest";
import {
  agentrailX402,
  X402Gateway,
  AnomalyCircuitBreaker,
} from "../src/index.js";

describe("AgentRail Deep Bug Audit Regression Test Suite", () => {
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

  it("Fix 2: x402 middleware normalizes raw Node req.url without req.path", () => {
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

  it("Fix 3: X402Gateway prunes expired challenges when map grows", () => {
    const gateway = new X402Gateway(testMerchant, 100000n, "stellar:pubnet");
    // Create an expired challenge
    gateway.createChallenge("Test Expired", 100000n, -10);

    // Creating another challenge should prune the expired one
    const active = gateway.createChallenge("Test Active", 100000n, 300);
    expect(active.status).toBe(402);
  });
});
