import { describe, it, expect, vi } from "vitest";
import { fetchWithX402Retry, X402RetryExhaustedError } from "../src/lib/x402-retry-fetch.js";
import { ScopedAllowance } from "../src/types.js";

const AGENT = "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
const DEST = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

function makeAllowance(maxStroops = 5_000_000n): ScopedAllowance {
  const now = Math.floor(Date.now() / 1000);
  return {
    id: "allow-retry-1",
    ownerPublicKey: DEST,
    agentPublicKey: AGENT,
    maxStroops,
    spentStroops: 0n,
    validFrom: now - 60,
    validUntil: now + 3600,
    allowedDestinations: [DEST],
    active: true,
  };
}

describe("fetchWithX402Retry auto-retry wrapper (#105)", () => {
  it("catches HTTP 402, deducts ScopedAllowance, attaches X-Payment-Authorization, and returns { data, receipt }", async () => {
    let calls = 0;
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      calls++;
      const headers = (init?.headers || {}) as Record<string, string>;
      if (calls === 1) {
        return new Response(
          JSON.stringify({ destination: DEST, amountStroops: "1000000", nonce: "nonce-105-ok" }),
          { status: 402 }
        );
      }
      expect(headers["X-Payment-Authorization"]).toBeTruthy();
      return new Response(JSON.stringify({ answer: 42 }), { status: 200 });
    });

    const allowance = makeAllowance(5_000_000n);
    const res = await fetchWithX402Retry<{ answer: number }>("https://api.example.com/tool", {
      allowance,
      agentPublicKey: AGENT,
      backoffMs: [0, 0, 0],
      fetchFn: mockFetch as unknown as typeof fetch,
    });

    expect(res.data).toEqual({ answer: 42 });
    expect(res.attempts).toBe(2);
    expect(res.receipt).toBeDefined();
    expect(allowance.spentStroops).toBe(1_000_000n);
  });

  it("enforces max-cap rejection when ScopedAllowance is insufficient", async () => {
    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ destination: DEST, amountStroops: "9000000", nonce: "nonce-overcap" }), { status: 402 })
    );

    await expect(
      fetchWithX402Retry("https://api.example.com/expensive", {
        allowance: makeAllowance(1_000_000n),
        agentPublicKey: AGENT,
        backoffMs: [0, 0, 0],
        fetchFn: mockFetch as unknown as typeof fetch,
      })
    ).rejects.toThrow(X402RetryExhaustedError);
  });

  it("caps retries at 3 attempts on persistent transient network failures", async () => {
    let calls = 0;
    const mockFetch = vi.fn(async () => {
      calls++;
      throw new Error("ETIMEDOUT");
    });

    await expect(
      fetchWithX402Retry("https://api.example.com/flaky", {
        allowance: makeAllowance(),
        agentPublicKey: AGENT,
        backoffMs: [0, 0, 0],
        fetchFn: mockFetch as unknown as typeof fetch,
      })
    ).rejects.toMatchObject({ code: "MAX_ATTEMPTS_EXCEEDED", attempts: 3 });
    expect(calls).toBe(3);
  });
});
