# AgentRail Protocol 🛰️🤖

[![CI](https://github.com/SorobanAgents/agentrail/actions/workflows/ci.yml/badge.svg)](https://github.com/SorobanAgents/agentrail/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@sparkysolutions/agentrail.svg?color=CB3837&logo=npm)](https://www.npmjs.com/package/@sparkysolutions/agentrail)
[![Live Simulator](https://img.shields.io/badge/Live%20Simulator-GitHub%20Pages-00D4B2.svg?logo=stellar)](https://sorobanagents.github.io/agentrail/)
[![SCF Activation](https://img.shields.io/badge/SCF%20Activation-Proposal%20Ready-7C3AED.svg)](SCF_ACTIVATION_PROPOSAL.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Stellar Testnet: Deployed](https://img.shields.io/badge/Stellar%20Testnet-CAXELKBY...-00D4B2.svg?logo=stellar)](https://stellar.expert/explorer/testnet/contract/CAXELKBYCZP5TML6X55GW62QUDSPUD74CRJ7FASCA7R44TJGEKF7ZQNQ)
[![TypeScript: Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg)](tsconfig.json)

**Autonomous AI Agent Scoped-Allowance & Micro-Settlement Protocol on Stellar & Soroban.**

AgentRail provides non-custodial scoped spending allowances, HTTP 402 micropayments, Proof-of-Task escrow, and Soroban smart-contract adapters for autonomous AI agents — **without exposing master private keys or requiring interactive wallet popups**.

> **Live Testnet Simulator:** [https://sorobanagents.github.io/agentrail/](https://sorobanagents.github.io/agentrail/)  
> **10-Minute Reviewer Guide:** [`docs/FOR-REVIEWERS.md`](docs/FOR-REVIEWERS.md) · **Evidence Index:** [`EVIDENCE.md`](EVIDENCE.md)  
> **SCF Activation Proposal:** [`SCF_ACTIVATION_PROPOSAL.md`](SCF_ACTIVATION_PROPOSAL.md) · **Security Policy:** [`SECURITY.md`](SECURITY.md)

---

## 🌐 Live Stellar Public Mainnet Settlement & Audit Attestation

AgentRail's autonomous agent spend settlement and receipt attestation are live on **Stellar Public Mainnet** (Protocol 30):

| Item | Network / Value | Independent Verification Link |
| :--- | :--- | :--- |
| **Agent Keypair** | Stellar Public Mainnet | [`GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY`](https://stellar.expert/explorer/public/account/GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY) |
| **Live Atomic Circular Arbitrage Tx** | Stellar Public Mainnet | [`9db7bfb9cb099faa781c3ef1fcb785c7414d35a6b4172c198d26a65b7a31e411`](https://stellar.expert/explorer/public/tx/9db7bfb9cb099faa781c3ef1fcb785c7414d35a6b4172c198d26a65b7a31e411) (`0.2000000` $\to$ `0.2000300 XLM`, 4-hop DEX PathPaymentStrictSend) |
| **x402 Mainnet Payment Verification Tx** | Stellar Public Mainnet | [`501219e2ed27683032d608ad375e537bf9e682bc1a28f1fbe7ae6f6488b0bcd9`](https://stellar.expert/explorer/public/tx/501219e2ed27683032d608ad375e537bf9e682bc1a28f1fbe7ae6f6488b0bcd9) (Ledger #65755025) |
| **Mainnet Settlement Tx** | Stellar Public Mainnet | [`1afd4afb9df3857466f70c09b8b5cabc514ac69c9aa1df316cf2168c5c72dcbb`](https://stellar.expert/explorer/public/tx/1afd4afb9df3857466f70c09b8b5cabc514ac69c9aa1df316cf2168c5c72dcbb) |
| **SEP-50 & Oracle Attestation Tx** | Stellar Public Mainnet | [`288f54bc6a2801c9357e0e21138420bdadedfcff76573c4e1c960c777c102f6a`](https://stellar.expert/explorer/public/tx/288f54bc6a2801c9357e0e21138420bdadedfcff76573c4e1c960c777c102f6a) |
| **ARBADGE Mainnet SAC Deployment** | Stellar Public Mainnet | [`38c160ebad0871362876930a04d11798891eb583780efee9bb791c9f4ddfd498`](https://stellar.expert/explorer/public/tx/38c160ebad0871362876930a04d11798891eb583780efee9bb791c9f4ddfd498) |
| **Mainnet SAC Contract ID** | Soroban Public Mainnet | [`CAQ3JEA3WWTQAOT7MSPHU2EYRKVOT4DIL2LIQCPOFRRJUP47YCZAPR2D`](https://stellar.expert/explorer/public/contract/CAQ3JEA3WWTQAOT7MSPHU2EYRKVOT4DIL2LIQCPOFRRJUP47YCZAPR2D) |

| **Protocol Version** | Mainnet | **Protocol 30 (Bell)** — CAP-84 Muxed & CAP-87 Quantum resistant |
| **Reflector Oracle Guard** | Live Multi-Asset | Dynamic staleness & circuit-breaker protection (XLM/USD $0.52 validated) |
| **SEP-50 Agent Badge Memo** | Public Ledger | `sep50-agt-fcb13755fdd4f1c1` (DIAMOND Tier, 99/100 Reputation, Soulbound) |
| **XOXNO Showcase ID** | Verified Marketplace | `sep50-agt-fcb13755fdd4f1c1` (20 BPS Royalty to `GBHRSZLBJNR32ERCZT6PE3HJVVQGXT5KWQXGL5SVEPJXUQUDXSDBCWVE`) |

| **Receipt Content SHA-256** | Hex Digest | `2fd862b3b23d9d84d62fe139aa9d96f35b96b844a61f5f8e6e7ca6dd95a15238` |
| **Immutable IPFS CID** | Pinata Gateway | [`QmdJowsxyyDjv8UxwgceawgpZN4zsDUDaKeSiqDpQX3p8a`](https://gateway.pinata.cloud/ipfs/QmdJowsxyyDjv8UxwgceawgpZN4zsDUDaKeSiqDpQX3p8a) |
| **Nirium Independent Proof** | Open Verification | [`https://nirium.xyz/verify?cid=QmdJowsxyyDjv8UxwgceawgpZN4zsDUDaKeSiqDpQX3p8a`](https://nirium.xyz/verify?cid=QmdJowsxyyDjv8UxwgceawgpZN4zsDUDaKeSiqDpQX3p8a) |
| **Ecosystem Attestation** | Nirium Protocol | Cited in [`nirium-protocol/nirium` EVIDENCE.md](https://github.com/nirium-protocol/nirium/blob/main/EVIDENCE.md) lines 75–76 & 99–100 |

---

## 🪐 Live Soroban Testnet Deployment (v0.2.0 — Real SAC Transfers & Proof-of-Task Escrow)

The upgraded AgentRail v0.2.0 Core Smart Contract (`contracts/agentrail/src/lib.rs`) executes real SEP-41 Native XLM SAC `transfer_from` scoped allowances, SHA-256 `Proof-of-Task` conditional escrow custody, and atomic 20 bps treasury routing on **Stellar Testnet** (`31.18 KB` optimized WASM):

| Parameter | On-Chain Verification |
| :--- | :--- |
| **Network** | Stellar Testnet (`Test SDF Network ; September 2015`) |
| **Contract ID (v0.2.0)** | [`CAXELKBYCZP5TML6X55GW62QUDSPUD74CRJ7FASCA7R44TJGEKF7ZQNQ`](https://stellar.expert/explorer/testnet/contract/CAXELKBYCZP5TML6X55GW62QUDSPUD74CRJ7FASCA7R44TJGEKF7ZQNQ) |
| **Settlement Token (Native XLM SAC)** | [`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |
| **Treasury Address** | [`GDDJH64X5VEXI7UWZMJA3YUG7ANYHKRRRFHLD2SF5OWEETNFBVYMRXZT`](https://stellar.expert/explorer/testnet/account/GDDJH64X5VEXI7UWZMJA3YUG7ANYHKRRRFHLD2SF5OWEETNFBVYMRXZT) |
| **Protocol Monetization Fee** | `20 bps` (0.20% per spend / escrow settlement) |
| **WASM Hash (SHA-256)** | `7a991eb64115be6e77d630345526e3fbc0090a38db3e1db8904905b871338b7c` |
| **WASM Upload Tx** | [`4822ac818aefd117368d73a619d1f95295b4f17a046747163c0580ea2ac20285`](https://stellar.expert/explorer/testnet/tx/4822ac818aefd117368d73a619d1f95295b4f17a046747163c0580ea2ac20285) |
| **Contract Creation Tx** | [`a3693f1179066e3ba9b57f24204ded6443b43c622f404adfce80976abb72fe9e`](https://stellar.expert/explorer/testnet/tx/a3693f1179066e3ba9b57f24204ded6443b43c622f404adfce80976abb72fe9e) |
| **Initialization Tx** | [`5523fc9b7e03f7a512d6e61d3144ca149a0b5bf37d039cf8eff5536e3742e25d`](https://stellar.expert/explorer/testnet/tx/5523fc9b7e03f7a512d6e61d3144ca149a0b5bf37d039cf8eff5536e3742e25d) |
| **Live SAC `execute_spend` Tx** | [`1bfee0c61b555300429cb022a6cdc1d9fef5b0db5200c142b2e77e1d44f8444d`](https://stellar.expert/explorer/testnet/tx/1bfee0c61b555300429cb022a6cdc1d9fef5b0db5200c142b2e77e1d44f8444d) (`0.998 XLM` to dest + `0.002 XLM` fee split) |
| **Live Escrow Lock (`2.00 XLM`) Tx** | [`445133c507ad89e42fb54028201950a1a3ddb07a3659edc619f3e2efaa080d8e`](https://stellar.expert/explorer/testnet/tx/445133c507ad89e42fb54028201950a1a3ddb07a3659edc619f3e2efaa080d8e) |
| **Live SHA-256 Escrow Release Tx** | [`77ef228d294b9d58f70dc518815fa28c863922b3a5fe925802221339939b45ad`](https://stellar.expert/explorer/testnet/tx/77ef228d294b9d58f70dc518815fa28c863922b3a5fe925802221339939b45ad) (`Error #14` verified on forged preimage) |
| **Deployer Address** | `GDQZK73NVQCDJTTUMOOLF7IZ55IY4GS2TF6SNE7P7DVJ7XWICYAGJJA5` |
| **Soroban SDK Version** | `27.0.2` (Target: `wasm32v1-none`) |
| **Legacy v0.1.0 Contract** | [`CBSWWN2CLUPW4VLYTGVJTT4XWXKF6LLJFQXEC7KK2KTAW3A26WIBZIN6`](https://stellar.expert/explorer/testnet/contract/CBSWWN2CLUPW4VLYTGVJTT4XWXKF6LLJFQXEC7KK2KTAW3A26WIBZIN6) |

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


> **Production Linux Deployment:** See the [Hardened systemd Deployment Guide](docs/deployment/systemd-guide.md) for running the AgentRail MCP Server as a background daemon with `EnvironmentFile` secrets and `journald` logging.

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
