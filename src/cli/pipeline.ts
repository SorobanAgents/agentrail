import { Keypair, Horizon, TransactionBuilder, Operation, Asset, Networks } from "@stellar/stellar-sdk";
import { anchorReceipt, buildSpendReceipt, ReceiptAnchorProvider, AnchorOutcome } from "../lib/receipts.js";
import { createAuditTrailProvider, AUDIT_TRAIL_MAINNET_URL, AUDIT_TRAIL_TESTNET_URL } from "../lib/audit-trail-provider.js";
import { SpendRequest, SpendResult } from "../types.js";

export const DEFAULT_TREASURY_ADDRESS = "GDDJH64X5VEXI7UWZMJA3YUG7ANYHKRRRFHLD2SF5OWEETNFBVYMRXZT";
export const DEFAULT_CONTRACT_ID = "CBSWWN2CLUPW4VLYTGVJTT4XWXKF6LLJFQXEC7KK2KTAW3A26WIBZIN6";
export const DEFAULT_HORIZON_URL = "https://horizon-testnet.stellar.org";
export const DEFAULT_PUBLIC_HORIZON_URL = "https://horizon.stellar.org";

/** Environment read by the receipt gate. Injectable so tests never depend on the real process env. */
export type ReceiptEnv = Record<string, string | undefined>;

export type ReceiptSkipReason = "disabled-by-flag" | "disabled-by-env" | "test-environment";

const OPT_OUT_VALUES = new Set(["0", "false", "off", "no"]);

/**
 * Decide whether a settled pipeline spend anchors its receipt.
 *
 * Receipts are on by default for pipeline spend settlement only. Order:
 * 1. `AGENTRAIL_RECEIPTS=0` (or false/off/no) turns them off, always.
 * 2. `anchorReceiptFlag: false` turns them off for that call.
 * 3. Under CI or vitest, the default live Audit Trail provider is never called.
 *    An injected provider (a mock) still runs, since it makes no network call.
 */
export function resolveReceiptGate(
  params: { anchorReceiptFlag?: boolean; hasInjectedProvider: boolean },
  env: ReceiptEnv = process.env
): { enabled: true } | { enabled: false; reason: ReceiptSkipReason } {
  const raw = env.AGENTRAIL_RECEIPTS?.trim().toLowerCase();
  if (raw !== undefined && OPT_OUT_VALUES.has(raw)) return { enabled: false, reason: "disabled-by-env" };
  if (params.anchorReceiptFlag === false) return { enabled: false, reason: "disabled-by-flag" };
  const underTest = Boolean(env.VITEST) || (env.CI !== undefined && env.CI !== "" && env.CI !== "false");
  if (underTest && !params.hasInjectedProvider) return { enabled: false, reason: "test-environment" };
  return { enabled: true };
}

export interface PipelineSpendParams {
  agentKeypair: Keypair;
  destinationAddress: string;
  treasuryAddress?: string;
  contractId?: string;
  allowanceId?: string;
  amountStroops: bigint;
  feeBps?: number;
  anchorReceiptFlag?: boolean;
  tag?: string;
  network?: "testnet" | "public";
  skipTreasury?: boolean;
  horizonUrl?: string;
  horizonServer?: Horizon.Server;
  auditProvider?: ReceiptAnchorProvider;
  /** Environment for the receipt gate. Defaults to `process.env`. */
  env?: ReceiptEnv;
}

export interface PipelineSpendResult {
  ok: boolean;
  txHash?: string;
  explorerUrl?: string;
  grossStroops: bigint;
  feeStroops: bigint;
  netStroops: bigint;
  receipt?: unknown;
  contentSha256?: string;
  anchorOutcome?: AnchorOutcome;
  /** Set when no receipt was anchored on purpose (opt-out, flag, or test environment). */
  receiptSkipped?: ReceiptSkipReason;
  error?: string;
}

/**
 * Execute an on-chain autonomous micro-spend pipeline on Stellar Testnet or Public Mainnet,
 * optionally routing protocol fees (20 bps) to the treasury, and anchoring an attested
 * cryptographic receipt to Nirium's Audit Trail.
 */
export async function executeOnChainPipelineSpend(
  params: PipelineSpendParams
): Promise<PipelineSpendResult> {
  const isPublic = params.network === "public";
  const treasuryAddress = params.treasuryAddress ?? DEFAULT_TREASURY_ADDRESS;
  const contractId = params.contractId ?? (isPublic ? undefined : DEFAULT_CONTRACT_ID);
  const allowanceId = params.allowanceId ?? `alw_pipeline_${Date.now()}`;
  const skipTreasury = params.skipTreasury ?? false;
  const feeBps = skipTreasury ? 0 : (params.feeBps ?? 20); // 20 bps = 0.20%

  const grossStroops = params.amountStroops;
  const feeStroops = (grossStroops * BigInt(feeBps)) / 10000n;
  const netStroops = grossStroops - feeStroops;

  const defaultHorizon = isPublic ? DEFAULT_PUBLIC_HORIZON_URL : DEFAULT_HORIZON_URL;
  const server = params.horizonServer ?? new Horizon.Server(params.horizonUrl ?? defaultHorizon);

  try {
    const account = await server.loadAccount(params.agentKeypair.publicKey());

    // Convert stroops (7 decimals) to string for Stellar payment operation
    const formatAmount = (stroops: bigint) => {
      const whole = stroops / 10000000n;
      const frac = (stroops % 10000000n).toString().padStart(7, "0");
      return `${whole}.${frac}`;
    };

    const netAmountStr = formatAmount(netStroops);
    const feeAmountStr = formatAmount(feeStroops);

    const builder = new TransactionBuilder(account, {
      fee: "1000",
      networkPassphrase: isPublic ? Networks.PUBLIC : Networks.TESTNET,
    }).addOperation(
      Operation.payment({
        destination: params.destinationAddress,
        asset: Asset.native(),
        amount: netAmountStr,
      })
    );

    if (feeStroops > 0n && !skipTreasury) {
      builder.addOperation(
        Operation.payment({
          destination: treasuryAddress,
          asset: Asset.native(),
          amount: feeAmountStr,
        })
      );
    }

    const tx = builder.setTimeout(30).build();
    tx.sign(params.agentKeypair);

    const submission = await server.submitTransaction(tx);
    const txHash = submission.hash;
    const explorerUrl = isPublic
      ? `https://stellar.expert/explorer/public/tx/${txHash}`
      : `https://stellar.expert/explorer/testnet/tx/${txHash}`;

    // The spend is settled from here on. Receipt work is fail-open: nothing below can
    // turn a settled spend into ok: false.
    const receiptStage = await buildAndAnchorReceipt(params, {
      txHash,
      isPublic,
      allowanceId,
      contractId,
      grossStroops,
      feeStroops,
      netStroops,
    });

    return {
      ok: true,
      txHash,
      explorerUrl,
      grossStroops,
      feeStroops,
      netStroops,
      ...receiptStage,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      grossStroops,
      feeStroops,
      netStroops,
      error: errorMsg,
    };
  }
}

async function buildAndAnchorReceipt(
  params: PipelineSpendParams,
  settled: {
    txHash: string;
    isPublic: boolean;
    allowanceId: string;
    contractId?: string;
    grossStroops: bigint;
    feeStroops: bigint;
    netStroops: bigint;
  }
): Promise<Pick<PipelineSpendResult, "receipt" | "contentSha256" | "anchorOutcome" | "receiptSkipped">> {
  try {
    const request: SpendRequest = {
      allowanceId: settled.allowanceId,
      agentPublicKey: params.agentKeypair.publicKey(),
      destination: params.destinationAddress,
      amountStroops: settled.grossStroops,
      timestamp: Math.floor(Date.now() / 1000),
    };

    const result: SpendResult = {
      ok: true,
      code: "SUCCESS",
      message: settled.isPublic
        ? "Pipeline payment settled on Stellar public mainnet"
        : "Pipeline payment settled on Stellar testnet",
      remainingStroops: 0n,
      feeStroops: settled.feeStroops,
      netStroops: settled.netStroops,
    };

    const receipt = buildSpendReceipt(request, result, {
      contractId: settled.contractId,
      txHash: settled.txHash,
    });

    const gate = resolveReceiptGate(
      { anchorReceiptFlag: params.anchorReceiptFlag, hasInjectedProvider: params.auditProvider !== undefined },
      params.env ?? process.env
    );
    if (!gate.enabled) {
      return { receipt, receiptSkipped: gate.reason };
    }

    const provider =
      params.auditProvider ??
      createAuditTrailProvider({ baseUrl: settled.isPublic ? AUDIT_TRAIL_MAINNET_URL : AUDIT_TRAIL_TESTNET_URL });
    const anchorOutcome = await anchorReceipt(receipt, provider, {
      tag: params.tag ?? "agentrail-pipeline-spend",
      network: settled.isPublic ? "pubnet" : "testnet",
      signerKeypair: params.agentKeypair,
    });

    return { receipt, contentSha256: anchorOutcome.contentSha256, anchorOutcome };
  } catch (err) {
    return {
      anchorOutcome: { ok: false, contentSha256: "", error: err instanceof Error ? err.message : String(err) },
    };
  }
}
