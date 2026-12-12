import { describe, it, expect, vi } from "vitest";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { executeOnChainPipelineSpend, resolveReceiptGate } from "../src/cli/pipeline.js";
import { createAuditTrailProvider, AUDIT_TRAIL_MAINNET_URL } from "../src/lib/audit-trail-provider.js";
import { hashReceipt, SpendReceipt } from "../src/lib/receipts.js";

function settledHorizon(agent: Keypair, hash = "f".repeat(64)) {
  return {
    loadAccount: vi.fn().mockResolvedValue({
      accountId: () => agent.publicKey(),
      sequenceNumber: () => "100",
      incrementSequenceNumber: () => {},
    }),
    submitTransaction: vi.fn().mockResolvedValue({ hash }),
  } as any;
}

describe("resolveReceiptGate", () => {
  it("is on by default outside CI and tests", () => {
    expect(resolveReceiptGate({ hasInjectedProvider: false }, {})).toEqual({ enabled: true });
  });

  it.each(["0", "false", "off", "no", " OFF "])("AGENTRAIL_RECEIPTS=%s turns receipts off, even with a provider", (v) => {
    expect(resolveReceiptGate({ hasInjectedProvider: true }, { AGENTRAIL_RECEIPTS: v })).toEqual({
      enabled: false,
      reason: "disabled-by-env",
    });
  });

  it("anchorReceiptFlag: false turns receipts off for that call", () => {
    expect(resolveReceiptGate({ anchorReceiptFlag: false, hasInjectedProvider: true }, {})).toEqual({
      enabled: false,
      reason: "disabled-by-flag",
    });
  });

  it.each([{ VITEST: "true" }, { CI: "true" }, { CI: "1" }])("never calls the live node under %o", (env) => {
    expect(resolveReceiptGate({ hasInjectedProvider: false }, env)).toEqual({
      enabled: false,
      reason: "test-environment",
    });
  });

  it("CI=false does not count as CI", () => {
    expect(resolveReceiptGate({ hasInjectedProvider: false }, { CI: "false" })).toEqual({ enabled: true });
  });

  it("an injected provider still runs under CI, since it makes no network call", () => {
    expect(resolveReceiptGate({ hasInjectedProvider: true }, { CI: "true", VITEST: "true" })).toEqual({ enabled: true });
  });
});

describe("pipeline spend receipts on by default", () => {
  it("skips the live node under vitest and still returns the settled spend", async () => {
    const agent = Keypair.random();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const result = await executeOnChainPipelineSpend({
      agentKeypair: agent,
      destinationAddress: Keypair.random().publicKey(),
      amountStroops: 10000000n,
      horizonServer: settledHorizon(agent),
    });
    expect(result.ok).toBe(true);
    expect(result.txHash).toBe("f".repeat(64));
    expect(result.receiptSkipped).toBe("test-environment");
    expect(result.anchorOutcome).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("AGENTRAIL_RECEIPTS=0 skips anchoring", async () => {
    const agent = Keypair.random();
    const provider = { anchor: vi.fn() };
    const result = await executeOnChainPipelineSpend({
      agentKeypair: agent,
      destinationAddress: Keypair.random().publicKey(),
      amountStroops: 10000000n,
      horizonServer: settledHorizon(agent),
      auditProvider: provider as any,
      env: { AGENTRAIL_RECEIPTS: "0" },
    });
    expect(result.ok).toBe(true);
    expect(result.receiptSkipped).toBe("disabled-by-env");
    expect(provider.anchor).not.toHaveBeenCalled();
  });

  it("fail-open: a provider that throws leaves the settled spend ok", async () => {
    const agent = Keypair.random();
    const provider = { anchor: vi.fn().mockRejectedValue(new Error("Audit Trail unreachable")) };
    const result = await executeOnChainPipelineSpend({
      agentKeypair: agent,
      destinationAddress: Keypair.random().publicKey(),
      amountStroops: 10000000n,
      horizonServer: settledHorizon(agent),
      auditProvider: provider as any,
      env: {},
    });
    expect(result.ok).toBe(true);
    expect(result.txHash).toBe("f".repeat(64));
    expect(result.anchorOutcome?.ok).toBe(false);
    expect(result.anchorOutcome && !result.anchorOutcome.ok && result.anchorOutcome.error).toContain("unreachable");
  });

  it("fail-open: a node that hangs times out and the spend stays ok", async () => {
    const agent = Keypair.random();
    const hangingFetch = vi.fn(
      (_url: string, init: { signal?: AbortSignal }) =>
        new Promise<never>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
        })
    );
    const provider = createAuditTrailProvider({ timeoutMs: 50, fetchImpl: hangingFetch as any });
    const result = await executeOnChainPipelineSpend({
      agentKeypair: agent,
      destinationAddress: Keypair.random().publicKey(),
      amountStroops: 10000000n,
      horizonServer: settledHorizon(agent),
      auditProvider: provider,
      env: {},
    });
    expect(result.ok).toBe(true);
    expect(result.anchorOutcome?.ok).toBe(false);
  });

  it("fail-open: a receipt that cannot be built leaves the settled spend ok", async () => {
    const agent = Keypair.random();
    const provider = { anchor: vi.fn() };
    // A muxed (M...) destination settles on Stellar but is not a valid receipt destination.
    const muxed = StrKey.encodeMed25519PublicKey(Buffer.concat([Keypair.random().rawPublicKey(), Buffer.alloc(8, 1)]));
    const result = await executeOnChainPipelineSpend({
      agentKeypair: agent,
      destinationAddress: muxed,
      amountStroops: 10000000n,
      skipTreasury: true,
      horizonServer: settledHorizon(agent),
      auditProvider: provider as any,
      env: {},
    });
    expect(result.ok).toBe(true);
    expect(result.txHash).toBe("f".repeat(64));
    expect(result.anchorOutcome?.ok).toBe(false);
    expect(provider.anchor).not.toHaveBeenCalled();
  });

  it("sends only the hash and the agent signature, which verifies against the agent key", async () => {
    const agent = Keypair.random();
    let sent: any;
    const fetchImpl = vi.fn(async (_url: string, init: { body: string }) => {
      sent = JSON.parse(init.body);
      return { ok: true, status: 200, json: async () => ({ cid: "QmX", content_sha256: sent.hash }) };
    });
    const result = await executeOnChainPipelineSpend({
      agentKeypair: agent,
      destinationAddress: Keypair.random().publicKey(),
      amountStroops: 10000000n,
      horizonServer: settledHorizon(agent),
      auditProvider: createAuditTrailProvider({ fetchImpl: fetchImpl as any }),
      env: {},
    });
    expect(result.ok).toBe(true);
    expect(result.anchorOutcome?.ok).toBe(true);
    expect(Object.keys(sent).sort()).toEqual(["agent", "hash", "network", "tag", "txHash"]);
    expect(Object.keys(sent.agent).sort()).toEqual(["id", "key", "signature"]);
    expect(sent.hash).toBe(hashReceipt(result.receipt as SpendReceipt));
    const body = JSON.stringify(sent);
    expect(body).not.toContain(agent.secret());
    expect(body).not.toContain("amountStroops");
    const ok = agent.verify(Buffer.from(`nirium-audit-v1:${sent.hash}`, "utf8"), Buffer.from(sent.agent.signature, "base64"));
    expect(ok).toBe(true);
  });

  it("uses the mainnet Audit Trail node by default when network is public", async () => {
    const agent = Keypair.random();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url: any, init: any) => {
      const h = JSON.parse(init.body).hash;
      return { ok: true, status: 200, json: async () => ({ cid: "QmMain", content_sha256: h }) } as any;
    });
    const result = await executeOnChainPipelineSpend({
      agentKeypair: agent,
      destinationAddress: Keypair.random().publicKey(),
      amountStroops: 10000n,
      network: "public",
      skipTreasury: true,
      horizonServer: settledHorizon(agent),
      env: {},
    });
    expect(result.ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toBe(`${AUDIT_TRAIL_MAINNET_URL}/api/audit/log`);
    fetchSpy.mockRestore();
  });
});
