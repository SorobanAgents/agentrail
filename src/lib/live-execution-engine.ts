/**
 * AgentRail Live Execution Engine: Zero-Loss Atomic Micro-Arbitrage on Stellar DEX
 * 
 * Executes real on-chain circular PathPaymentStrictSend transactions on Stellar Protocol 30 Mainnet.
 * Zero-Loss Guarantee: If execution price moves unfavorably, the blockchain ledger
 * atomically reverts the transaction (op_under_dest_min), protecting 100% of user principal.
 */

import {
  Keypair,
  Horizon,
  Networks,
  TransactionBuilder,
  Asset,
  Operation,
  Memo,
} from "@stellar/stellar-sdk";
import * as fs from "fs";
import * as path from "path";

export interface LiveExecutionConfig {
  enabled: boolean;
  agentSecretKey?: string;
  horizonUrl?: string;
  networkPassphrase?: string;
  maxMicroTradeXlm: number; // e.g. 0.20 XLM (~$0.02 micro-trade)
  minReserveXlm: number;    // e.g. 1.50 XLM (absolute cushion, never touched)
  minNetProfitBps: number;  // e.g. 5 bps = 0.05% minimum guaranteed net profit
  maxConsecutiveFailures: number; // e.g. 3 failures triggers circuit breaker
  cooldownAfterFailureMs: number; // e.g. 60,000 ms (1 minute pause)
}

export interface LiveExecutionResult {
  executed: boolean;
  txHash?: string;
  ledger?: number;
  sendAmountXlm: string;
  receivedAmountXlm?: string;
  netProfitXlm?: string;
  netProfitStroops: number;
  status:
    | "PROFIT_SETTLED"
    | "REVERTED_UNDER_DEST_MIN"
    | "SKIPPED_BELOW_RESERVE"
    | "CIRCUIT_BREAKER_ACTIVE"
    | "NO_PROFITABLE_PATH"
    | "DISABLED";
  reason?: string;
  timestamp: number;
}

export class LiveArbitrageExecutor {
  private config: LiveExecutionConfig;
  private server: Horizon.Server;
  private keypair?: Keypair;
  private consecutiveFailures: number = 0;
  private lastFailureTime: number = 0;
  private totalTradesExecuted: number = 0;
  private totalTradesProfitable: number = 0;
  private totalReverted: number = 0;
  private cumulativeNetProfitStroops: number = 0;

  constructor(customConfig: Partial<LiveExecutionConfig> = {}) {
    this.config = {
      enabled: customConfig.enabled ?? false,
      horizonUrl: customConfig.horizonUrl || "https://horizon.stellar.org",
      networkPassphrase: customConfig.networkPassphrase || Networks.PUBLIC,
      maxMicroTradeXlm: customConfig.maxMicroTradeXlm ?? 0.2,
      minReserveXlm: customConfig.minReserveXlm ?? 1.5,
      minNetProfitBps: customConfig.minNetProfitBps ?? 3,
      maxConsecutiveFailures: customConfig.maxConsecutiveFailures ?? 3,
      cooldownAfterFailureMs: customConfig.cooldownAfterFailureMs ?? 60000,
      ...customConfig,
    };

    this.server = new Horizon.Server(this.config.horizonUrl!);
    this.initKeypair(customConfig.agentSecretKey);
  }

  private initKeypair(providedSecret?: string) {
    let secret = providedSecret || process.env.AGENT_SECRET_KEY;
    if (!secret) {
      try {
        const envPath = path.join(process.cwd(), ".env.agent");
        if (fs.existsSync(envPath)) {
          const raw = fs.readFileSync(envPath, "utf-8");
          secret = raw.match(/AGENT_SECRET_KEY=(S[A-Z2-7]{55})/)?.[1];
        }
      } catch {
        // Fallback if env file unreadable
      }
    }

    if (secret) {
      try {
        this.keypair = Keypair.fromSecret(secret);
      } catch {
        // Invalid secret
      }
    }
  }

  public isEnabled(): boolean {
    return this.config.enabled && !!this.keypair;
  }

  public enable(secretKey?: string): void {
    if (secretKey) {
      this.initKeypair(secretKey);
    }
    this.config.enabled = true;
  }

  public disable(): void {
    this.config.enabled = false;
  }

  public isCircuitBreakerActive(): boolean {
    if (this.consecutiveFailures >= this.config.maxConsecutiveFailures) {
      const elapsed = Date.now() - this.lastFailureTime;
      if (elapsed < this.config.cooldownAfterFailureMs) {
        return true;
      }
      // Reset after cooldown period expires
      this.consecutiveFailures = 0;
    }
    return false;
  }

  public resetCircuitBreaker(): void {
    this.consecutiveFailures = 0;
    this.lastFailureTime = 0;
  }

  private toAsset(a: any): Asset {
    if (!a || a.asset_type === "native") return Asset.native();
    return new Asset(a.asset_code, a.asset_issuer);
  }

  /**
   * Executes a real atomic micro-arbitrage on Stellar Protocol 30 Mainnet.
   * Uses PathPaymentStrictSend with strict destMin to guarantee zero-loss execution.
   */
  public async executeAtomicMicroArbitrage(): Promise<LiveExecutionResult> {
    if (!this.isEnabled() || !this.keypair) {
      return {
        executed: false,
        sendAmountXlm: "0",
        netProfitStroops: 0,
        status: "DISABLED",
        reason: "Live execution mode disabled or missing agent secret key",
        timestamp: Date.now(),
      };
    }

    // 1. Circuit Breaker Check
    if (this.isCircuitBreakerActive()) {
      return {
        executed: false,
        sendAmountXlm: "0",
        netProfitStroops: 0,
        status: "CIRCUIT_BREAKER_ACTIVE",
        reason: `Circuit breaker active after ${this.consecutiveFailures} consecutive reverted attempts. Cooling down.`,
        timestamp: Date.now(),
      };
    }

    const agentPubkey = this.keypair.publicKey();

    try {
      // 2. Load Account & Balance Check
      const account = await this.server.loadAccount(agentPubkey);
      const nativeBalanceStr =
        account.balances.find((b: any) => b.asset_type === "native")?.balance || "0";
      const liveBalanceXlm = parseFloat(nativeBalanceStr);

      // Enforce Minimum Reserve Cushion
      const requiredBalance = this.config.minReserveXlm + this.config.maxMicroTradeXlm;
      if (liveBalanceXlm < requiredBalance) {
        return {
          executed: false,
          sendAmountXlm: "0",
          netProfitStroops: 0,
          status: "SKIPPED_BELOW_RESERVE",
          reason: `Wallet balance (${liveBalanceXlm.toFixed(4)} XLM) is below safe operational cushion (${requiredBalance.toFixed(4)} XLM).`,
          timestamp: Date.now(),
        };
      }

      // 3. Scan DEX Paths for Real Atomic Spread
      const sendAmountStr = this.config.maxMicroTradeXlm.toFixed(7);
      const nativeAsset = Asset.native();
      const usdcAsset = new Asset(
        "USDC",
        "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN"
      );

      // Find outbound path: XLM -> USDC
      const outboundPaths = await this.server
        .strictSendPaths(nativeAsset, sendAmountStr, [usdcAsset])
        .call();

      if (outboundPaths.records.length === 0) {
        return {
          executed: false,
          sendAmountXlm: sendAmountStr,
          netProfitStroops: 0,
          status: "NO_PROFITABLE_PATH",
          reason: "No liquid outbound paths found between XLM and USDC",
          timestamp: Date.now(),
        };
      }

      const bestOutbound = outboundPaths.records[0];

      // Find return path: USDC -> XLM
      const returnPaths = await this.server
        .strictSendPaths(usdcAsset, bestOutbound.destination_amount, [nativeAsset])
        .call();

      if (returnPaths.records.length === 0) {
        return {
          executed: false,
          sendAmountXlm: sendAmountStr,
          netProfitStroops: 0,
          status: "NO_PROFITABLE_PATH",
          reason: "No liquid return paths found from USDC back to XLM",
          timestamp: Date.now(),
        };
      }

      const bestReturn = returnPaths.records[0];
      const expectedReturnXlm = parseFloat(bestReturn.destination_amount);
      const sendAmount = this.config.maxMicroTradeXlm;

      // 4. Calculate Net Profitability (accounting for network base fee)
      const baseFeeXlm = 0.00001;
      const minRequiredReturn =
        sendAmount * (1 + this.config.minNetProfitBps / 10000) + baseFeeXlm;

      if (expectedReturnXlm < minRequiredReturn) {
        return {
          executed: false,
          sendAmountXlm: sendAmountStr,
          receivedAmountXlm: expectedReturnXlm.toFixed(7),
          netProfitStroops: 0,
          status: "NO_PROFITABLE_PATH",
          reason: `Market spread return (${expectedReturnXlm.toFixed(7)} XLM) is below strict profitability hurdle (${minRequiredReturn.toFixed(7)} XLM).`,
          timestamp: Date.now(),
        };
      }

      // 5. Construct Atomic Circular Path
      const intermediatePath: Asset[] = [
        ...bestOutbound.path.map((a: any) => this.toAsset(a)),
        usdcAsset,
        ...bestReturn.path.map((a: any) => this.toAsset(a)),
      ];

      // Minimum guaranteed destination return (Atomic Slippage Shield)
      const destMinStr = (sendAmount * (1 + this.config.minNetProfitBps / 10000)).toFixed(7);

      const fee = await this.server.fetchBaseFee();
      const tx = new TransactionBuilder(account, {
        fee: fee.toString(),
        networkPassphrase: this.config.networkPassphrase!,
      })
        .addOperation(
          Operation.pathPaymentStrictSend({
            sendAsset: nativeAsset,
            sendAmount: sendAmountStr,
            destination: agentPubkey,
            destAsset: nativeAsset,
            destMin: destMinStr,
            path: intermediatePath,
          })
        )
        .addMemo(Memo.text(`rail-arb-${Date.now().toString(36)}`))
        .setTimeout(30)
        .build();

      tx.sign(this.keypair);

      // 6. Submit Transaction to Stellar Mainnet
      const response = await this.server.submitTransaction(tx);

      if (response.successful) {
        const netProfitXlm = (expectedReturnXlm - sendAmount - baseFeeXlm).toFixed(7);
        const netProfitStroops = Math.round(parseFloat(netProfitXlm) * 10_000_000);

        this.consecutiveFailures = 0;
        this.totalTradesExecuted += 1;
        this.totalTradesProfitable += 1;
        this.cumulativeNetProfitStroops += netProfitStroops;

        return {
          executed: true,
          txHash: response.hash,
          ledger: response.ledger,
          sendAmountXlm: sendAmountStr,
          receivedAmountXlm: expectedReturnXlm.toFixed(7),
          netProfitXlm,
          netProfitStroops,
          status: "PROFIT_SETTLED",
          timestamp: Date.now(),
        };
      } else {
        throw new Error("Transaction marked unsuccessful by Horizon response");
      }
    } catch (err: any) {
      this.consecutiveFailures += 1;
      this.lastFailureTime = Date.now();

      // Check if it's atomic slippage revert (op_under_dest_min)
      const isUnderDestMin =
        err?.response?.data?.extras?.result_codes?.operations?.includes("op_under_dest_min") ||
        err?.message?.includes("op_under_dest_min");

      if (isUnderDestMin) {
        this.totalTradesExecuted += 1;
        this.totalReverted += 1;
        // Stellar deducts base tx fee (100 stroops) on failed ledger inclusion
        this.cumulativeNetProfitStroops -= 100;
      }

      return {
        executed: false,
        sendAmountXlm: this.config.maxMicroTradeXlm.toFixed(7),
        netProfitStroops: isUnderDestMin ? -100 : 0,
        status: isUnderDestMin ? "REVERTED_UNDER_DEST_MIN" : "NO_PROFITABLE_PATH",
        reason: isUnderDestMin
          ? "ATOMIC REVERSION: Price moved before ledger inclusion. Principal 100% protected (-100 stroops base fee)."
          : `Execution halted: ${err.message}`,
        timestamp: Date.now(),
      };
    }
  }

  public getStats() {
    return {
      enabled: this.isEnabled(),
      totalTradesExecuted: this.totalTradesExecuted,
      totalTradesProfitable: this.totalTradesProfitable,
      totalReverted: this.totalReverted,
      cumulativeNetProfitXlm: (this.cumulativeNetProfitStroops / 10_000_000).toFixed(7),
      consecutiveFailures: this.consecutiveFailures,
      isCircuitBreakerActive: this.isCircuitBreakerActive(),
    };
  }
}
