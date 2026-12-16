# AgentRail Protocol 🛰️🤖

[![CI](https://github.com/SorobanAgents/agentrail/actions/workflows/ci.yml/badge.svg)](https://github.com/SorobanAgents/agentrail/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@sparkysolutions/agentrail.svg?color=CB3837&logo=npm)](https://www.npmjs.com/package/@sparkysolutions/agentrail)
[![Live Simulator](https://img.shields.io/badge/Live%20Simulator-GitHub%20Pages-00D4B2.svg?logo=stellar)](https://sorobanagents.github.io/agentrail/)
[![SCF Activation](https://img.shields.io/badge/SCF%20Activation-Proposal%20Ready-7C3AED.svg)](SCF_ACTIVATION_PROPOSAL.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Stellar Testnet: Deployed](https://img.shields.io/badge/Stellar%20Testnet-CCRNWAZW...-00D4B2.svg?logo=stellar)](https://stellar.expert/explorer/testnet/contract/CCRNWAZWLVNPNAZXQNKGUTQC7NYZXSBTAQWDI65WCRDS4APVUHZO2BXL)
[![TypeScript: Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg)](tsconfig.json)

**AgentRail is a programmable spending account for AI agents on Stellar & Soroban: set a budget, scope permissions, and let agents pay APIs without exposing the treasury key.**

> **5-Minute Reviewer Guide:** [`docs/FOR-REVIEWERS.md`](docs/FOR-REVIEWERS.md) · **Full On-Chain Evidence:** [`EVIDENCE.md`](EVIDENCE.md) · **Live Simulator:** [sorobanagents.github.io/agentrail](https://sorobanagents.github.io/agentrail/) · **Security Policy:** [`SECURITY.md`](SECURITY.md)

---

## 📊 Verification & Audit Status

| Layer | Status | Independent Verification |
| :--- | :--- | :--- |
| **Soroban Smart Contract (Testnet)** | Deployed (`v0.2.1`, Hardened) | [`CCRNWAZWLVNPNAZXQNKGUTQC7NYZXSBTAQWDI65WCRDS4APVUHZO2BXL`](https://stellar.expert/explorer/testnet/contract/CCRNWAZWLVNPNAZXQNKGUTQC7NYZXSBTAQWDI65WCRDS4APVUHZO2BXL) (WASM SHA-256: `4c8aad6d...`) |
| **Stellar Mainnet Tx Proofs** | Verified settlement & x402 txs | [`GBHM5SCH...`](https://stellar.expert/explorer/public/account/GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY) · full tx index in [`EVIDENCE.md`](EVIDENCE.md) |
| **@x402/stellar v2 Wire Compat** | Supported (`exact`, `stellar:testnet`/`pubnet`) | Tested against Rumble Fish `stellar-x402` & ROZO `mpp-router` |
| **Smart-Contract Security Audit** | **Pre-Audit (Unaudited)** | Rust `cargo test` + TS `vitest` + CI `security:check`; 3rd-party audit planned before mainnet custody |

*(Detailed Mainnet/Testnet transaction hashes, IPFS CIDs, and Nirium receipt proofs are catalogued in [`EVIDENCE.md`](EVIDENCE.md).)*

---

## 💰 Built-In Protocol Fee Monetization

AgentRail implements a sustainable on-chain protocol monetization engine:
- **Zero Friction Micro-Fee:** A standard fee of 20 basis points (0.20%) is calculated and routed automatically on every agent spend.
- **Treasury Payout Route:** Every micro-spend splits the payment on-chain: 99.80% settles to the service destination, while 0.20% routes directly to the designated protocol treasury wallet.
- **Configurable Governance:** Contract admin can adjust protocol fee parameters via `set_protocol_fee(treasury, fee_bps)` capped safely at 5.00% (500 bps).
- **Audit-Ready Events:** Dedicated Soroban topic events `("fee", "set")` and `("fee", "route")` provide real-time transaction transparency for on-chain indexing.

---

## ⚡ The Problem: Why Traditional Crypto Wallets Fail for AI

1. **Master Key Vulnerability:** Giving an autonomous agent full custody of a root private key (`S...`) means a single prompt injection or hallucination can drain the entire treasury.
2. **Human Popups Break Autonomy:** Standard browser extensions (Freighter, MetaMask) require manual 2FA clicks, completely breaking 24/7 background AI agents.
3. **Gas Fees Kill Micropayments:** Ethereum ($2–$10 gas) and Solana congestion make $0.0001 per-query inference payments economically impossible.
4. **Soroban State Archival (TTL Rent):** Soroban smart contracts and storage freeze if time-to-live (TTL) ledgers expire without active rent bumping.

---

## 🚀 The Solution: How AgentRail Works

```mermaid
sequenceDiagram
    autonumber
    actor Human as Human Master / Treasury
    participant Vault as AgentRail Soroban Vault
    participant Agent as Autonomous AI Agent
    participant Service as AI API / Data Provider

    Human->>Vault: Provision Scoped Allowance (Max 10 USDC, 24h Epoch)
    Vault-->>Agent: Grant Ephemeral Session Authorization
    Agent->>Service: Query Data / Compute Task
    Service-->>Agent: Return Output + Invoice (0.001 USDC)
    Agent->>Vault: Spend Request (Signed by Session Key)
    Vault->>Vault: Verify Epoch, Limit & Destination
    Vault->>Service: Settle Instant Micro-Payment (3s Finality)
```

---

## Key Architecture & Capabilities

- **Cryptographic Scoped Allowances:** Time-bounded, maximum-spend capped allowances stored in Soroban smart contracts (`contracts/agentrail/src/lib.rs`) with designated routing rules.
- **Sub-Cent Real-Time Streaming:** Deterministic payment calculations (`micro-stream.ts`) for pay-as-you-query API and inference usage in native XLM/USDC on Stellar.
- **Proof-of-Task Escrow:** SHA-256 output commitment custody (`conditional-escrow.ts` & Soroban contract escrow) ensuring funds only release when verifiable commitments match.
- **Autonomous State TTL Keeper:** Soroban ledger monitoring and rent extension calculator (`ttl-keeper.ts`) preventing state archival freeze.
- **Zero-Loss Circular PathPayment Execution:** Circular `PathPaymentStrictSend` executor (`live-execution-engine.ts`) with strict `destMin` ledger protection on Stellar DEX.
- **HTTP 402 Stellar Gateway:** Express-compatible middleware (`x402-gateway.ts` / `x402-pipeline.ts`) enforcing on-chain Horizon/RPC settlement verification and nonce replay protection.
- **AXIS CLOB DEX & Reflector Guards:** Real AXIS Mainnet ticker ingestion & slippage guards (`axis-clob-provider.ts`) and staleness/deviation checks (`reflector-oracle-adapter.ts`).

---

## 5-Minute Quickstart

Clone the repository and run the TypeScript + Rust verification suites locally:

```bash
git clone https://github.com/SorobanAgents/agentrail.git
cd agentrail
npm install
npm test
npm run build
cd contracts/agentrail && cargo test
```

---

## MCP Server (Model Context Protocol)

AgentRail includes a Model Context Protocol (MCP) stdio server for **Claude Desktop**, **Cursor**, **Windsurf**, and autonomous agent runtimes.

### 1-Line Config for Claude Desktop & Cursor
Add this to your `claude_desktop_config.json` or Cursor MCP settings:

```json
{
  "mcpServers": {
    "agentrail": {
      "command": "npx",
      "args": ["-y", "@sparkysolutions/agentrail"]
    }
  }
}
```

### Exposed MCP Tools (`src/cli/mcp-stdio.ts`):
- `agentrail_discover_services` / `agentrail_register_service`: Service discovery and registration in `AgentRegistry`.
- `agentrail_evaluate_spend`: Pre-flight scoped-allowance budget, epoch, and address-poisoning check.
- `agentrail_settle_x402_challenge`: Verify and settle an HTTP 402 challenge nonce/payment payload.
- `agentrail_swarm_node_status`: Query hierarchical sub-agent delegation nodes on [`soroban-swarm-allowance`](https://github.com/SorobanAgents/soroban-swarm-allowance).
- `agentrail_inference_escrow_status`: Query Ed25519 attested AI inference escrows on [`soroban-inference-escrow`](https://github.com/SorobanAgents/soroban-inference-escrow).
- `agentrail_profit_vault_status`: Query atomic post-condition Profit-Invariant Vault state on [`soroban-profit-invariant-vault`](https://github.com/SorobanAgents/soroban-profit-invariant-vault).
- `agentrail_get_oracle_price`: Read oracle asset feed status with staleness & deviation guards (`ReflectorOracleAdapter`).
- `agentrail_issue_agent_badge`: Issue non-transferable verification credential metadata (`AgentBadgeIssuer`).
- `agentrail_sentinel_audit`: Pre-flight transaction memo injection scan, address format check, and single-tx cap validation.

---

## 🧩 Integrated Soroban Protocol 30 Companion Contracts

AgentRail natively integrates 3 standalone, verified Rust/Soroban Protocol 30 smart contracts (`SorobanContractsClient`) live on **Stellar Testnet**:

| Protocol Contract | Testnet Contract ID | Novel Capability | GitHub Repo |
| :--- | :--- | :--- | :--- |
| **`soroban-swarm-allowance`** | [`CACOOQDXYS5KW42CEPV4UAYGGBXCJW5RX5UOJ7THDDFV5GIHJR2M56DW`](https://stellar.expert/explorer/testnet/contract/CACOOQDXYS5KW42CEPV4UAYGGBXCJW5RX5UOJ7THDDFV5GIHJR2M56DW) | Hierarchical `parent -> child` sub-allowance tree + 1-tx `freeze_subtree` kill-switch | [`SorobanAgents/soroban-swarm-allowance`](https://github.com/SorobanAgents/soroban-swarm-allowance) |
| **`soroban-inference-escrow`** | [`CAYMWEJLIFOOR7JGQLECW7Y4LQRZAE3U2K43PJG4J6DNV4GKOMQUNY7C`](https://stellar.expert/explorer/testnet/contract/CAYMWEJLIFOOR7JGQLECW7Y4LQRZAE3U2K43PJG4J6DNV4GKOMQUNY7C) | Zero-exposure Ed25519 attested encrypted-delivery AI inference escrow | [`SorobanAgents/soroban-inference-escrow`](https://github.com/SorobanAgents/soroban-inference-escrow) |
| **`soroban-profit-invariant-vault`** | [`CCZMKHD2XWAZY7HWLO4F4RV53LXH3XLX6PNFNVPJPYPIXQGDUDSXGUOX`](https://stellar.expert/explorer/testnet/contract/CCZMKHD2XWAZY7HWLO4F4RV53LXH3XLX6PNFNVPJPYPIXQGDUDSXGUOX) | On-chain post-condition `after_bal >= before_bal + min_profit` atomic rollback vault | [`SorobanAgents/soroban-profit-invariant-vault`](https://github.com/SorobanAgents/soroban-profit-invariant-vault) |

---

## 📦 SDK Usage Example

```typescript
import { AgentRailClient, usdcToStroops } from "@sparkysolutions/agentrail";

const client = new AgentRailClient();

// 1. Provision a scoped allowance for an autonomous agent
client.registerAllowance({
  id: "agent-session-001",
  ownerPublicKey: "GOWNER...",
  agentPublicKey: "GAGENT...",
  maxStroops: usdcToStroops("10.00"), // 10 USDC ceiling
  spentStroops: 0n,
  validFrom: Math.floor(Date.now() / 1000),
  validUntil: Math.floor(Date.now() / 1000) + 86400, // 24 hours
  active: true,
});

// 2. Autonomous agent authorizes a micro-payment for API inference
const result = client.spend({
  allowanceId: "agent-session-001",
  agentPublicKey: "GAGENT...",
  destination: "GAPIPROVIDER...",
  amountStroops: usdcToStroops("0.0025"), // $0.0025 per query
  timestamp: Math.floor(Date.now() / 1000),
});

console.log("Spend Status:", result.code, "Remaining:", result.remainingStroops);
```

---

## 🧾 Optional Public Receipts

Opt-in and off the payment path. After a successful spend or a proof-of-task check, build a canonical receipt and anchor only its SHA-256 hash to a public Audit Trail node. You get back a CID that anyone can re-check at https://nirium.xyz/verify without an account. The receipt itself stays with you, and a proof-of-task receipt never includes the raw output or nonce. If anchoring fails, `anchorReceipt` returns `{ ok: false }` instead of throwing, so the spend is unaffected.

```typescript
import { anchorReceipt, buildSpendReceipt, createAuditTrailProvider } from "@sparkysolutions/agentrail";

const provider = createAuditTrailProvider(); // testnet node; pass { baseUrl: AUDIT_TRAIL_MAINNET_URL } for mainnet

if (result.ok) {
  const receipt = buildSpendReceipt(request, result, { contractId: "CCONTRACT...", txHash }); // txHash is optional
  const anchored = await anchorReceipt(receipt, provider, { tag: "agentrail-spend" });
  if (anchored.ok) console.log("Receipt:", anchored.verifyUrl);
}

// Proof-of-task: buildTaskProofReceipt({ taskId, agentWorkerPublicKey, taskCommitmentHash, verification, timestamp })
```

### 🚀 Live On-Chain Pipeline Spend Anchoring (Nirium Integration)

Beyond simulated sandbox runs, AgentRail features real on-chain pipeline spend settlement paired with cryptographically attested Nirium audit receipts (`npm run pipeline:settle`):

- **Real Stellar Payment:** Autonomous agent submits a real payment on Stellar Testnet with protocol fee routing (20 bps / 0.20% split directly to the protocol treasury).
- **Canonical Spend Receipt:** Generates canonical deterministic JSON with contract ID, allowance ID, agent public key, merchant destination, fee split, and transaction hash.
- **Ed25519 Agent Attestation:** The agent signs the audit commitment (`nirium-audit-v1:<sha256>`) using its own Ed25519 keypair.
- **Audit Trail Anchoring:** The cryptographic digest and agent signature are anchored to Nirium's live testnet audit node, producing a tamper-evident IPFS CID and open verification URL.

**On by default for pipeline spend settlement only.** `executeOnChainPipelineSpend` anchors a receipt after every settled spend; every other helper stays opt-in. It never blocks settlement: receipt building and anchoring run after the payment is final, and any failure or timeout comes back as `anchorOutcome: { ok: false }` while the spend result stays `ok: true`. Only the SHA-256 hash, the agent's signature over `nirium-audit-v1:<hash>`, the tx hash, the tag and the network leave AgentRail. With `network: "public"` the default node is the mainnet Audit Trail node.

| Switch | Effect |
| --- | --- |
| `AGENTRAIL_RECEIPTS=0` (or `false`, `off`, `no`) | Off for every pipeline spend, even with an injected provider |
| `anchorReceiptFlag: false` | Off for that call |
| `CI` or `VITEST` set | The live node is never called; an injected test provider still runs |

When a receipt is skipped on purpose, the result carries `receiptSkipped` (`disabled-by-env`, `disabled-by-flag` or `test-environment`).

#### Verified Live Testnet Run

| Item | Proof & Value |
| :--- | :--- |
| **Transaction Hash** | [`14e72e04051d75430933d4245cb9dbfdd14e0c79bcaff0bd58a2f2839562385b`](https://stellar.expert/explorer/testnet/tx/14e72e04051d75430933d4245cb9dbfdd14e0c79bcaff0bd58a2f2839562385b) |
| **Gross Spend** | `1.0000000 XLM` (`10000000 stroops`) |
| **Protocol Fee (20 bps)** | `0.0020000 XLM` (`20000 stroops`) routed to Treasury [`GDDJH64X...`](https://stellar.expert/explorer/testnet/account/GDDJH64X5VEXI7UWZMJA3YUG7ANYHKRRRFHLD2SF5OWEETNFBVYMRXZT) |
| **Net to Merchant** | `0.9980000 XLM` (`9980000 stroops`) |
| **Agent Key** | `GBUQET3WRS4XLV6YYODLLFDQCZIODR3FDA3BUSHB4X6F36K6B6BAHPSQ` |
| **Receipt SHA-256** | `fc48ce2f221ea080377856ba8c07cb2c3fa469ab914ee394e349066c2b662fda` |
| **Agent Ed25519 Signature** | `ZX3bO2gbSQB3Gqa4q5YCD8bpifj7vlwlDnnnKUaB1w6C+6P2ak+dg8DULoUfIlyNwhiK4f6ucG3oFQOgCoU/CQ==` |
| **Tamper-Evident IPFS CID** | [`QmaYP7Lr2kRGLrdPHf1BYwLz7nSk9aC4xyU8s2ageGypm4`](https://gateway.pinata.cloud/ipfs/QmaYP7Lr2kRGLrdPHf1BYwLz7nSk9aC4xyU8s2ageGypm4) |
| **Nirium Independent Proof** | [`https://nirium.xyz/verify?cid=QmaYP7Lr2kRGLrdPHf1BYwLz7nSk9aC4xyU8s2ageGypm4`](https://nirium.xyz/verify?cid=QmaYP7Lr2kRGLrdPHf1BYwLz7nSk9aC4xyU8s2ageGypm4) |
| **Tag** | `agentrail-pipeline-spend` |

---

## Stellar Drips Wave Program

AgentRail participates in the **Stellar Drips Wave Program**.

- **Contributor Guidelines:** See [`CONTRIBUTING.md`](CONTRIBUTING.md).
- **Security Policy:** See [`SECURITY.md`](SECURITY.md).
- **Release History:** See [`CHANGELOG.md`](CHANGELOG.md).
- **On-Chain Claim:** Compliant [`FUNDING.json`](FUNDING.json) at repo root.
- **Discord Community (`Sparky SorobanAgents`):** [https://discord.gg/NJKWyQ97AV](https://discord.gg/NJKWyQ97AV) (`#agentrail`, `#wave-issues`, `#dev-help`)

---

## 📄 License

Licensed under the [MIT License](LICENSE).
