/**
 * AgentRail Protocol — Soroban Smart Contract Client Suite
 *
 * Unified TypeScript adapter for all 4 live AgentRail Soroban Protocol 30 contracts:
 * 1. AgentRail Core Vault v0.2.1 (`CCRNWA...` - Hardened Scoped Allowance + Bound-Worker Escrow)
 * 2. Soroban Swarm Allowance (`CACOOQ...` - Hierarchical Multi-Agent Sub-Allowance Delegation Tree)
 * 3. Soroban Inference Escrow (`CAYMWE...` - Zero-Exposure Ed25519 Encrypted-Delivery Escrow)
 * 4. Soroban Profit-Invariant Vault (`CCZMKH...` - Atomic Post-Condition Rollback Agent Vault)
 */

import {
  Account,
  Address,
  Asset,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";

export const SOROBAN_TESTNET_CONTRACTS = {
  vaultV2: "CCRNWAZWLVNPNAZXQNKGUTQC7NYZXSBTAQWDI65WCRDS4APVUHZO2BXL",
  swarmAllowance: "CACOOQDXYS5KW42CEPV4UAYGGBXCJW5RX5UOJ7THDDFV5GIHJR2M56DW",
  inferenceEscrow: "CAYMWEJLIFOOR7JGQLECW7Y4LQRZAE3U2K43PJG4J6DNV4GKOMQUNY7C",
  profitInvariantVault: "CCZMKHD2XWAZY7HWLO4F4RV53LXH3XLX6PNFNVPJPYPIXQGDUDSXGUOX",
  nativeXlmSacTestnet: Asset.native().contractId(Networks.TESTNET),
} as const;

export const DEFAULT_SOROBAN_TESTNET_RPC = "https://soroban-testnet.stellar.org";
const SIMULATION_SOURCE_ACCOUNT = "GDQZK73NVQCDJTTUMOOLF7IZ55IY4GS2TF6SNE7P7DVJ7XWICYAGJJA5";

export interface SorobanContractsConfig {
  rpcUrl?: string;
  networkPassphrase?: string;
  contracts?: Partial<typeof SOROBAN_TESTNET_CONTRACTS>;
}

/**
 * Recursively converts BigInt fields to decimal strings so results serialize cleanly over MCP / JSON.
 */
function serializeBigInts<T>(value: T): any {
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (Array.isArray(value)) {
    return value.map(serializeBigInts);
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = serializeBigInts(v);
    }
    return out;
  }
  return value;
}

export class SorobanContractsClient {
  private readonly server: rpc.Server;
  private readonly networkPassphrase: string;
  public readonly contracts: typeof SOROBAN_TESTNET_CONTRACTS;

  constructor(config: SorobanContractsConfig = {}) {
    this.server = new rpc.Server(config.rpcUrl || DEFAULT_SOROBAN_TESTNET_RPC);
    this.networkPassphrase = config.networkPassphrase || Networks.TESTNET;
    this.contracts = {
      ...SOROBAN_TESTNET_CONTRACTS,
      ...config.contracts,
    };
  }

  /**
   * Shared read-only Soroban RPC simulator helper.
   */
  private async simulateRead(
    contractId: string,
    method: string,
    ...args: xdr.ScVal[]
  ): Promise<any> {
    const contract = new Contract(contractId);
    const dummyAcc = new Account(SIMULATION_SOURCE_ACCOUNT, "0");
    const tx = new TransactionBuilder(dummyAcc, {
      fee: "100",
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim) || !sim.result?.retval) {
      throw new Error(
        `Soroban read failed (${contractId}.${method}): ${rpc.Api.isSimulationError(sim) ? sim.error : "missing retval"}`
      );
    }
    return serializeBigInts(scValToNative(sim.result.retval));
  }

  // ── Live Contract Queries ───────────────────────────────────────────────

  public async getVaultV2Version(): Promise<string> {
    return this.simulateRead(this.contracts.vaultV2, "get_version");
  }

  public async getScopedAllowance(ownerPublicKey: string, agentPublicKey: string): Promise<any> {
    return this.simulateRead(
      this.contracts.vaultV2,
      "get_allowance",
      new Address(ownerPublicKey).toScVal(),
      new Address(agentPublicKey).toScVal()
    );
  }

  public async getSwarmNode(agentPublicKey: string): Promise<any> {
    return this.simulateRead(
      this.contracts.swarmAllowance,
      "get_node",
      new Address(agentPublicKey).toScVal()
    );
  }

  public async getInferenceEscrow(taskId: string): Promise<any> {
    return this.simulateRead(
      this.contracts.inferenceEscrow,
      "get_inference",
      xdr.ScVal.scvSymbol(taskId)
    );
  }

  public async getProfitVault(
    ownerPublicKey: string,
    agentPublicKey: string,
    tokenAddress: string = this.contracts.nativeXlmSacTestnet
  ): Promise<any> {
    return this.simulateRead(
      this.contracts.profitInvariantVault,
      "get_vault",
      new Address(ownerPublicKey).toScVal(),
      new Address(agentPublicKey).toScVal(),
      new Address(tokenAddress).toScVal()
    );
  }

  // ── Unsigned Soroban Operation Builders ─────────────────────────────────

  public buildDelegateSubAgentOp(
    parentAgent: string,
    childAgent: string,
    subMaxStroops: bigint,
    requestedValidUntil: bigint
  ): xdr.Operation {
    return new Contract(this.contracts.swarmAllowance).call(
      "delegate_sub_agent",
      new Address(parentAgent).toScVal(),
      new Address(childAgent).toScVal(),
      nativeToScVal(subMaxStroops, { type: "i128" }),
      nativeToScVal(requestedValidUntil, { type: "u64" })
    );
  }

  public buildSpendDelegatedOp(
    agent: string,
    destination: string,
    amountStroops: bigint
  ): xdr.Operation {
    return new Contract(this.contracts.swarmAllowance).call(
      "spend_delegated",
      new Address(agent).toScVal(),
      new Address(destination).toScVal(),
      nativeToScVal(amountStroops, { type: "i128" })
    );
  }

  public buildFreezeSubtreeOp(caller: string, targetAgent: string): xdr.Operation {
    return new Contract(this.contracts.swarmAllowance).call(
      "freeze_subtree",
      new Address(caller).toScVal(),
      new Address(targetAgent).toScVal()
    );
  }

  public buildLockInferenceOp(params: {
    client: string;
    taskId: string;
    provider: string;
    providerEd25519Pk: Uint8Array;
    amountStroops: bigint;
    promptHash: Uint8Array;
    deadline: bigint;
    tokenAddress?: string;
  }): xdr.Operation {
    const token = params.tokenAddress || this.contracts.nativeXlmSacTestnet;
    return new Contract(this.contracts.inferenceEscrow).call(
      "lock_inference",
      new Address(params.client).toScVal(),
      xdr.ScVal.scvSymbol(params.taskId),
      new Address(params.provider).toScVal(),
      xdr.ScVal.scvBytes(Buffer.from(params.providerEd25519Pk)),
      new Address(token).toScVal(),
      nativeToScVal(params.amountStroops, { type: "i128" }),
      xdr.ScVal.scvBytes(Buffer.from(params.promptHash)),
      nativeToScVal(params.deadline, { type: "u64" })
    );
  }

  public buildSettleInferenceOp(
    taskId: string,
    ciphertextDigest: Uint8Array,
    signature: Uint8Array
  ): xdr.Operation {
    return new Contract(this.contracts.inferenceEscrow).call(
      "settle_inference",
      xdr.ScVal.scvSymbol(taskId),
      xdr.ScVal.scvBytes(Buffer.from(ciphertextDigest)),
      xdr.ScVal.scvBytes(Buffer.from(signature))
    );
  }

  public buildDepositProfitVaultOp(params: {
    owner: string;
    agent: string;
    amountStroops: bigint;
    minProfitStroops: bigint;
    tokenAddress?: string;
  }): xdr.Operation {
    const token = params.tokenAddress || this.contracts.nativeXlmSacTestnet;
    return new Contract(this.contracts.profitInvariantVault).call(
      "deposit_vault",
      new Address(params.owner).toScVal(),
      new Address(params.agent).toScVal(),
      new Address(token).toScVal(),
      nativeToScVal(params.amountStroops, { type: "i128" }),
      nativeToScVal(params.minProfitStroops, { type: "i128" })
    );
  }
}
