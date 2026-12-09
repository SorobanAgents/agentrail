import { describe, it, expect, vi } from "vitest";
import {
  X402Gateway,
  signWebhookPayload,
  verifyWebhookSignature,
} from "../src/lib/x402-gateway.js";

const DEST = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const PAYER = "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";

describe("X402Gateway webhook notification bridge (#75)", () => {
  it("signs and verifies HMAC-SHA256 webhook payloads", () => {
    const raw = JSON.stringify({ event: "x402.payment.settled", receiptHash: "abc123" });
    const sig = signWebhookPayload(raw, "top-secret-key");
    expect(sig.startsWith("sha256=")).toBe(true);
    expect(verifyWebhookSignature(raw, sig, "top-secret-key")).toBe(true);
    expect(verifyWebhookSignature(raw, sig, "wrong-secret")).toBe(false);
    expect(verifyWebhookSignature(raw + "!", sig, "top-secret-key")).toBe(false);
  });

  it("dispatches signed POST webhook with exponential backoff up to 3 attempts on settlement", async () => {
    let calls = 0;
    let lastSig = "";
    let lastBody = "";
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      calls++;
      const headers = (init?.headers || {}) as Record<string, string>;
      lastSig = headers["X-AgentRail-Signature"] || "";
      lastBody = String(init?.body || "");
      if (calls < 3) return new Response("Service Unavailable", { status: 503 });
      return new Response("OK", { status: 200 });
    });

    const secret = "webhook-hmac-secret-93c3";
    const gateway = new X402Gateway(DEST, 1000000n, "stellar:testnet", undefined, {
      webhookUrl: "https://indexer.example.com/webhooks/x402",
      webhookSecret: secret,
      webhookMaxAttempts: 3,
      webhookBaseDelayMs: 1,
      webhookFetch: mockFetch as unknown as typeof fetch,
    });

    const challenge = gateway.createChallenge("Paid API call");
    const result = gateway.verifyPayment({
      txHash: "a".repeat(64),
      payerPublicKey: PAYER,
      destination: DEST,
      amountStroops: challenge.amountStroops,
      nonce: challenge.nonce,
      timestamp: Math.floor(Date.now() / 1000),
    });

    expect(result.ok).toBe(true);
    expect(result.receiptHash).toBeTruthy();
    const delivered = await gateway.lastWebhookDelivery;
    expect(delivered).toBe(true);
    expect(calls).toBe(3);
    expect(verifyWebhookSignature(lastBody, lastSig, secret)).toBe(true);
    const parsed = JSON.parse(lastBody);
    expect(parsed.receiptHash).toBe(result.receiptHash);
    expect(parsed.event).toBe("x402.payment.settled");
  });
});
