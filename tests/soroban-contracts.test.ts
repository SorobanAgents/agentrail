import { describe, it, expect, vi, afterEach } from "vitest";
import { Keypair, xdr } from "@stellar/stellar-sdk";
import * as crypto from "crypto";
import {
  SorobanContractsClient,
  SOROBAN_TESTNET_CONTRACTS,
} from "../src/lib/soroban-contracts.js";
import { AgentRegistry } from "../src/lib/agent-registry.js";
import { AgentRailMcpServer } from "../src/lib/mcp-server.js";

describe("SorobanContractsClient - Unified 4-Contract Protocol Adapter", () => {
  const client = new SorobanContractsClient();
  const kp1 = Keypair.random();
  const kp2 = Keypair.random();

  it("exposes valid live Testnet contract IDs for all 4 contracts", () => {
    expect(client.contracts.vaultV2).toBe(SOROBAN_TESTNET_CONTRACTS.vaultV2);
    expect(client.contracts.swarmAllowance).toBe(SOROBAN_TESTNET_CONTRACTS.swarmAllowance);
    expect(client.contracts.inferenceEscrow).toBe(SOROBAN_TESTNET_CONTRACTS.inferenceEscrow);
    expect(client.contracts.profitInvariantVault).toBe(
      SOROBAN_TESTNET_CONTRACTS.profitInvariantVault
    );
    expect(client.contracts.vaultV2.startsWith("C")).toBe(true);
    expect(client.contracts.swarmAllowance.startsWith("C")).toBe(true);
    expect(client.contracts.inferenceEscrow.startsWith("C")).toBe(true);
    expect(client.contracts.profitInvariantVault.startsWith("C")).toBe(true);
  });

  it("builds valid Soroban XDR operations for Swarm, Inference Escrow, and Profit Vault", () => {
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
    const delegateOp = client.buildDelegateSubAgentOp(
      kp1.publicKey(),
      kp2.publicKey(),
      30_000_000n,
      deadline
    );
    expect(delegateOp).toBeInstanceOf(xdr.Operation);

    const spendOp = client.buildSpendDelegatedOp(kp2.publicKey(), kp1.publicKey(), 5_000_000n);
    expect(spendOp).toBeInstanceOf(xdr.Operation);

    const freezeOp = client.buildFreezeSubtreeOp(kp1.publicKey(), kp2.publicKey());
    expect(freezeOp).toBeInstanceOf(xdr.Operation);

    const promptHash = crypto.createHash("sha256").update("prompt-hash").digest();
    const cipherDigest = crypto.createHash("sha256").update("cipher-digest").digest();
    const lockOp = client.buildLockInferenceOp({
      client: kp1.publicKey(),
      taskId: "inf_unit_1",
      provider: kp2.publicKey(),
      providerEd25519Pk: kp2.rawPublicKey(),
      amountStroops: 10_000_000n,
      promptHash,
      deadline,
    });
    expect(lockOp).toBeInstanceOf(xdr.Operation);

    const sig = kp2.sign(Buffer.concat([promptHash, cipherDigest]));
    const settleOp = client.buildSettleInferenceOp("inf_unit_1", cipherDigest, sig);
    expect(settleOp).toBeInstanceOf(xdr.Operation);

    const depositOp = client.buildDepositProfitVaultOp({
      owner: kp1.publicKey(),
      agent: kp2.publicKey(),
      amountStroops: 50_000_000n,
      minProfitStroops: 100_000n,
    });
    expect(depositOp).toBeInstanceOf(xdr.Operation);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("queries Vault v0.2.0 version and Inf Escrow record via Soroban RPC adapter", async () => {
    if (process.env.RUN_LIVE_TESTNET !== "1") {
      vi.spyOn(SorobanContractsClient.prototype as any, "simulateRead").mockImplementation(
        async (_contractId: unknown, method: unknown) => {
          if (method === "get_version") return "0.2.0";
          return { task_id: "inf_live", amount_stroops: "20000000", status: "Settled" };
        }
      );
    }
    const version = await client.getVaultV2Version();
    expect(version).toBe("0.2.0");

    const liveEscrow = await client.getInferenceEscrow("inf_live");
    expect(liveEscrow).toBeDefined();
    expect(liveEscrow.amount_stroops).toBe("20000000");
  });

  it("registers and executes MCP status tools for Swarm, Inference Escrow, and Profit Vault", async () => {
    if (process.env.RUN_LIVE_TESTNET !== "1") {
      vi.spyOn(SorobanContractsClient.prototype as any, "simulateRead").mockResolvedValue({
        task_id: "inf_live",
        amount_stroops: "20000000",
        status: "Settled",
      });
    }
    const mcp = new AgentRailMcpServer(new AgentRegistry());
    const toolNames = mcp.getTools().map((t) => t.name);

    expect(toolNames).toContain("agentrail_swarm_node_status");
    expect(toolNames).toContain("agentrail_inference_escrow_status");
    expect(toolNames).toContain("agentrail_profit_vault_status");

    const escrowStatus = await mcp.executeTool("agentrail_inference_escrow_status", {
      taskId: "inf_live",
    });
    expect(escrowStatus.contractId).toBe(SOROBAN_TESTNET_CONTRACTS.inferenceEscrow);
    expect(escrowStatus.escrow.amount_stroops).toBe("20000000");
  });
});
