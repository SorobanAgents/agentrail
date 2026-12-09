import { describe, it, expect } from "vitest";
import { X402Gateway, WELL_KNOWN_TOKENS, STROOPS_PER_UNIT } from "../src/lib/x402-gateway.js";

const DEST = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const PAYER = "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
const CUSTOM_SAC = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

describe("X402Gateway multi-token EURC and custom Soroban SAC support (#74)", () => {
  it("issues and verifies Circle EURC challenge with 7-decimal stroop accounting", () => {
    const gateway = new X402Gateway(DEST, 1n * STROOPS_PER_UNIT, "stellar:pubnet");
    const challenge = gateway.createChallenge("EU cross-border call", 25_000_000n, 300, {
      assetCode: "EURC",
    });

    expect(challenge.asset).toBe("EURC");
    expect(challenge.tokenContractId).toBe(WELL_KNOWN_TOKENS.EURC.tokenContractId);
    expect(challenge.amountStroops).toBe("25000000");

    const ok = gateway.verifyPayment({
      txHash: "1".repeat(64),
      payerPublicKey: PAYER,
      destination: DEST,
      amountStroops: "25000000",
      asset: "EURC",
      tokenContractId: WELL_KNOWN_TOKENS.EURC.tokenContractId,
      nonce: challenge.nonce,
      timestamp: Math.floor(Date.now() / 1000),
    });
    expect(ok.ok).toBe(true);
    expect(ok.code).toBe("AUTHORIZED");
  });

  it("rejects mismatched tokenContractId or asset on custom Soroban SAC challenge", () => {
    const gateway = new X402Gateway(DEST, 10_000_000n, "stellar:testnet");
    const challenge = gateway.createChallenge("Custom SAC tool call", 5_000_000n, 300, {
      assetCode: "AGENT",
      tokenContractId: CUSTOM_SAC,
    });

    const wrongContract = gateway.verifyPayment({
      txHash: "2".repeat(64),
      payerPublicKey: PAYER,
      destination: DEST,
      amountStroops: "5000000",
      asset: "AGENT",
      tokenContractId: WELL_KNOWN_TOKENS.USDC.tokenContractId,
      nonce: challenge.nonce,
      timestamp: Math.floor(Date.now() / 1000),
    });
    expect(wrongContract.ok).toBe(false);
    expect(wrongContract.code).toBe("TOKEN_MISMATCH");

    const valid = gateway.verifyPayment({
      txHash: "3".repeat(64),
      payerPublicKey: PAYER,
      destination: DEST,
      amountStroops: "5000000",
      asset: "AGENT",
      tokenContractId: CUSTOM_SAC,
      nonce: challenge.nonce,
      timestamp: Math.floor(Date.now() / 1000),
    });
    expect(valid.ok).toBe(true);
  });
});
