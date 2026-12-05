# Stellar Community Fund (SCF) — Activation Award Proposal 🛰️

## Project Overview

- **Project Name:** AgentRail Protocol
- **Tagline:** Autonomous AI Agent Scoped-Allowance & Micro-Settlement Protocol on Stellar & Soroban (Protocol 30)
- **Organization / Repository:** [SorobanAgents/agentrail](https://github.com/SorobanAgents/agentrail)
- **npm Package:** [`@sparkysolutions/agentrail@0.1.7`](https://www.npmjs.com/package/@sparkysolutions/agentrail) *(note: distinct from unscoped `agentrail` on npm)*
- **Live Testnet Core Vault (v0.2.0):** [`CAXELKBYCZP5TML6X55GW62QUDSPUD74CRJ7FASCA7R44TJGEKF7ZQNQ`](https://stellar.expert/explorer/testnet/contract/CAXELKBYCZP5TML6X55GW62QUDSPUD74CRJ7FASCA7R44TJGEKF7ZQNQ) *(supersedes v0.1.0 `CBSWWN2CLUPW4VLYTGVJTT4XWXKF6LLJFQXEC7KK2KTAW3A26WIBZIN6`)*
- **Mainnet SAC Contract ID:** [`CAQ3JEA3WWTQAOT7MSPHU2EYRKVOT4DIL2LIQCPOFRRJUP47YCZAPR2D`](https://stellar.expert/explorer/public/contract/CAQ3JEA3WWTQAOT7MSPHU2EYRKVOT4DIL2LIQCPOFRRJUP47YCZAPR2D)
- **Interactive Web Simulator:** [https://sorobanagents.github.io/agentrail/](https://sorobanagents.github.io/agentrail/)
- **Reviewer Evidence Index:** [`EVIDENCE.md`](EVIDENCE.md) · [`docs/FOR-REVIEWERS.md`](docs/FOR-REVIEWERS.md)
- **Track:** Activation Award ($15,000 in USDC / XLM)
- **Duration:** 60 Days (2 Milestones)
- **Applicant:** Mukesh Biswas (`sparkysolutions10-pixel` / Sparky Solutions)
- **ORCID:** [`0009-0008-2818-6579`](https://orcid.org/0009-0008-2818-6579)
- **Discord Handle:** `mukesh_sparky` (Stellar Devs Discord: `#scf-general`)

---

## 1. Executive Summary & Problem Statement

As autonomous AI agents (powered by LLM frameworks such as ElizaOS, LangChain, AutoGen, and CrewAI) transition from passive text chatbots into active economic actors, they urgently require the ability to conduct **sub-cent, programmatic micropayments** to purchase data, pay for model inference, trigger compute jobs, and contract peer agents.

However, traditional Web3 infrastructure presents critical security and economic roadblocks for autonomous agents:

1. **Root Key Custody Vulnerability:** Granting an autonomous agent root custody of a private key (`S...`) exposes the entire treasury. A single prompt injection attack, hallucination, or logic flaw can result in total balance drainage.
2. **Interactive Wallet Prompts Break Autonomy:** Standard Web3 browser extensions (e.g. Freighter, MetaMask) rely on interactive user confirmation popups. Fully autonomous, 24/7 background agents cannot click human confirmation modals.
3. **Prohibitive Transaction Fees on Other L1s:** Gas fees on Ethereum ($2–$10) or network congestion on other networks make streaming $0.0005 per-query micro-settlements economically infeasible.
4. **Soroban State Archival Hazards:** Smart contract state on Soroban requires active Time-to-Live (TTL) rent management. Without automated TTL bumping, an agent's allowance state risks archival freeze during critical execution windows.

---

## 2. The Solution: Why Stellar & Soroban?

**AgentRail** solves these challenges by establishing an autonomous economic layer natively on Soroban:

- **Cryptographic Scoped Allowances:** Human treasury managers or smart contracts provision time-bounded, maximum-spend allowances to ephemeral agent session keys. Agents can autonomously sign micro-transactions without ever touching master private keys.
- **Strict Budget & Velocity Caps:** Allowances enforce maximum cumulative spend limits, epoch time windows (validFrom / validUntil), and explicit destination whitelist filters directly inside Soroban contract storage.
- **Circuit Breaker Emergency Freeze:** If an agent encounters anomalous behavior, the allowance owner can instantly pause spending with single-transaction finality.
- **Why Stellar?**
  - **Sub-Second Finality (3-5s):** Enables real-time pay-as-you-go inference streams.
  - **Fraction-of-a-Cent Fees (~0.00001 XLM):** Makes sub-cent machine-to-machine micro-settlements economically viable.
  - **Predictable State Rent Model:** Soroban's TTL architecture allows AgentRail to implement automated rent extension keepers.
  - **Native USDC Liquidity:** Direct settlement in Circle USDC on Stellar without fragile cross-chain bridges.

---

## 3. Current Progress & Proof of Execution

AgentRail is **NOT** a theoretical concept. Prior to requesting grant funding, we have already built, audited, published on npm, and deployed verified **Stellar Testnet & Public Mainnet** prototypes (full verification links in [`EVIDENCE.md`](EVIDENCE.md) and [`docs/FOR-REVIEWERS.md`](docs/FOR-REVIEWERS.md)):

- **Soroban Smart Contract v0.2.0 (Rust / Soroban SDK `v27.0.2`):**
  - Compiled and optimized to **31.18 KB wasm** (`31,929` bytes, `wasm32v1-none`).
  - Implements real SEP-41 Native XLM SAC `transfer_from` scoped allowances, SHA-256 `Proof-of-Task` conditional escrow custody & deadline refunds, circuit breaker pause/unpause, and 20 bps protocol fee routing.
  - **33 automated Rust contract unit tests** (`cargo test` -> 33 passed, 0 failed).
- **TypeScript SDK, MCP Server & Security Audit (`@sparkysolutions/agentrail@0.1.7`):**
  - Published live on npm as [`@sparkysolutions/agentrail`](https://www.npmjs.com/package/@sparkysolutions/agentrail) with strict TypeScript (`tsc --noEmit` -> 0 errors) and MCP stdio CLI (`agentrail` / `agentrail-mcp`).
  - **34 Vitest test suites / 202 automated tests passing** (`npm test`), including adversarial x402 replay fuzzing (`1,000` randomized permutations), Reflector oracle bounds, TTL keeper, AXIS CLOB DEX integration, and live Soroban Testnet RPC simulations (`npm run security:check` -> 0 security violations).
- **Live Stellar Testnet Deployments (4 Protocol Contracts):**
  - **Core Vault v0.2.0:** [`CAXELKBYCZP5TML6X55GW62QUDSPUD74CRJ7FASCA7R44TJGEKF7ZQNQ`](https://stellar.expert/explorer/testnet/contract/CAXELKBYCZP5TML6X55GW62QUDSPUD74CRJ7FASCA7R44TJGEKF7ZQNQ) *(supersedes v0.1.0 `CBSWWN2CLUPW4VLYTGVJTT4XWXKF6LLJFQXEC7KK2KTAW3A26WIBZIN6`)*
  - **Swarm Allowance:** [`CACOOQDXYS5KW42CEPV4UAYGGBXCJW5RX5UOJ7THDDFV5GIHJR2M56DW`](https://stellar.expert/explorer/testnet/contract/CACOOQDXYS5KW42CEPV4UAYGGBXCJW5RX5UOJ7THDDFV5GIHJR2M56DW)
  - **Inference Escrow:** [`CAYMWEJLIFOOR7JGQLECW7Y4LQRZAE3U2K43PJG4J6DNV4GKOMQUNY7C`](https://stellar.expert/explorer/testnet/contract/CAYMWEJLIFOOR7JGQLECW7Y4LQRZAE3U2K43PJG4J6DNV4GKOMQUNY7C)
  - **Profit-Invariant Vault:** [`CCZMKHD2XWAZY7HWLO4F4RV53LXH3XLX6PNFNVPJPYPIXQGDUDSXGUOX`](https://stellar.expert/explorer/testnet/contract/CCZMKHD2XWAZY7HWLO4F4RV53LXH3XLX6PNFNVPJPYPIXQGDUDSXGUOX)
  - Deployer: `GDQZK73NVQCDJTTUMOOLF7IZ55IY4GS2TF6SNE7P7DVJ7XWICYAGJJA5` | Treasury: `GDDJH64X5VEXI7UWZMJA3YUG7ANYHKRRRFHLD2SF5OWEETNFBVYMRXZT` (20 bps protocol fee)
- **Live Stellar Public Mainnet & Nirium Audit Proofs:**
  - **Mainnet SAC Contract ID:** [`CAQ3JEA3WWTQAOT7MSPHU2EYRKVOT4DIL2LIQCPOFRRJUP47YCZAPR2D`](https://stellar.expert/explorer/public/contract/CAQ3JEA3WWTQAOT7MSPHU2EYRKVOT4DIL2LIQCPOFRRJUP47YCZAPR2D)
  - **Mainnet Settlement Tx:** [`1afd4afb9df3857466f70c09b8b5cabc514ac69c9aa1df316cf2168c5c72dcbb`](https://stellar.expert/explorer/public/tx/1afd4afb9df3857466f70c09b8b5cabc514ac69c9aa1df316cf2168c5c72dcbb)
  - **x402 Live Settlement Tx:** [`501219e2ed27683032d608ad375e537bf9e682bc1a28f1fbe7ae6f6488b0bcd9`](https://stellar.expert/explorer/public/tx/501219e2ed27683032d608ad375e537bf9e682bc1a28f1fbe7ae6f6488b0bcd9)
  - **Atomic 4-Hop DEX PathPayment Tx:** [`9db7bfb9cb099faa781c3ef1fcb785c7414d35a6b4172c198d26a65b7a31e411`](https://stellar.expert/explorer/public/tx/9db7bfb9cb099faa781c3ef1fcb785c7414d35a6b4172c198d26a65b7a31e411)
  - **Independent Nirium Audit Receipt & Reciprocal Citation:** IPFS CID [`QmdJowsxyyDjv8UxwgceawgpZN4zsDUDaKeSiqDpQX3p8a`](https://nirium.xyz/verify?cid=QmdJowsxyyDjv8UxwgceawgpZN4zsDUDaKeSiqDpQX3p8a) (cited in `nirium-protocol/nirium` `EVIDENCE.md`).
- **Interactive Web Simulator Dashboard:**
  - Deployed at [`https://sorobanagents.github.io/agentrail/`](https://sorobanagents.github.io/agentrail/)
  - Features real-time Freighter testnet wallet connection, interactive allowance vault creation, emergency pause toggle, real-time micro-spend triggers, 10x swarm burst simulation, and live Soroban event logging.

---

## 4. Architecture & Technical Design

```
+--------------------------------------------------------------------------+
|                        HUMAN TREASURY / DAPP                             |
|  - Holds Master Account (GDQZ...JJA5)                                    |
|  - Provisions Scoped Allowance via Soroban Contract                      |
+-------------------------------------+------------------------------------+
                                      |
                                      v
+--------------------------------------------------------------------------+
|                  AGENTRAIL SOROBAN SMART CONTRACT v0.2.0                 |
|                   (CAXELKBYCZP5TML6X55GW62QUDSPUD74CR...)                 |
|  - Allowance Vault: (Owner, AgentSessionKey, MaxStroops, Spent, Epoch)   |
|  - Proof-of-Task Escrow: SHA-256 commitment custody & deadline refunds   |
|  - Security: Only designated agent key can spend within active epoch     |
|  - Circuit Breaker: Emergency pause flag disables unauthorized drains    |
|  - Fee Engine: 20 bps split (99.8% to Service, 0.2% to Protocol Treasury)|
|  - TTL Keeper: Automated ledger extension prevents state archival       |
+-------------------+-----------------------------------+------------------+
                    |                                   |
                    v                                   v
+--------------------------------------+  +--------------------------------+
|        AUTONOMOUS AI AGENT           |  |       API / SERVICE HOST       |
|  - Holds ephemeral session key       |  |  - Receives micro-settlement   |
|  - Autonomous spend(allowance_id,    |  |  - Delivers inference / data   |
|    amount, destination)              |  |    output without human 2FA    |
+--------------------------------------+  +--------------------------------+
```

---

## 5. Milestones & Deliverables

### Milestone 1: Core Protocol Hardening, Testnet Validation & Live Visualizer (Month 1 — $7,500)
- **Status:** Complete & Ready for Verification
- **Deliverables:**
  1. **Rust Soroban Core Contract (v0.2.0):** Finalized smart contract implementing SEP-41 SAC `transfer_from` scoped allowances, SHA-256 `Proof-of-Task` escrow, epoch time boundaries, cumulative spend tracking, 20 bps protocol fee split, and emergency circuit breaker.
  2. **Comprehensive Test Suite:** 33 Rust unit tests (`cargo test`) and 34 Vitest TypeScript suites / 202 tests (`npm test`) verifying all security boundaries, replay fuzzing, and error codes.
  3. **Stellar Testnet & Public Mainnet Deployments:** Verified `v0.2.0` contract on Stellar Testnet (`CAXELKBY...`) plus live mainnet SAC & x402 settlement transactions (`EVIDENCE.md`).
  4. **Interactive Web Simulator:** Live browser visualizer on GitHub Pages allowing anyone in the Stellar community to connect Freighter, create an allowance, test micro-spends, and inspect contract events.
  5. **Open Source Documentation & CI:** Complete setup documentation, reviewer verification guide (`docs/FOR-REVIEWERS.md`), and GitHub Actions CI + anti-drainer security checks.

### Milestone 2: AI Agent Framework Adapters, Mainnet Hardening & Developer Onboarding (Month 2 — $7,500)
- **Status:** In Progress (Core SDK & Adapters Live; Video & Mainnet Production Onboarding Remaining)
- **Deliverables:**
  1. **Official npm SDK Package *(Published — `v0.1.7`)*:** [`@sparkysolutions/agentrail`](https://www.npmjs.com/package/@sparkysolutions/agentrail) live on npm with full TypeScript definitions, MCP stdio CLI (`agentrail`), and zero-config Soroban RPC clients.
  2. **Universal AI Framework Adapters *(Implemented in `src/plugins/` & `src/lib/universal-adapters.ts`)*:** Ready-to-use tool schemas and adapters for ElizaOS, LangChain/CrewAI, OpenAI, DeepSeek, and Google Gemini (`FunctionDeclaration`) — next: external developer quickstart templates & companion packages.
  3. **Automated Soroban TTL Keeper Daemon *(Core Utility Built — `src/lib/ttl-keeper.ts`)*:** Next: standalone Docker/systemd worker guide and mainnet keeper telemetry alerts.
  4. **SEP-10 & Mainnet x402 Production Guide:** Reference implementation and walkthrough showing how production web APIs verify agent identity, SEP-10 sessions, and x402 receipts on Stellar Mainnet.
  5. **Public Video Walkthrough & Tutorial *(Pending Recording)*:** Step-by-step video demonstration showcasing an autonomous agent provisioning scoped allowances, settling x402 requests, and verifying Nirium/IPFS receipts end-to-end.

---

## 6. Budget Breakdown ($15,000 USD)

| Item | Allocation | Description |
| :--- | :--- | :--- |
| **Smart Contract Engineering & Security Audit** | $5,000 | Soroban contract development, formal invariant testing, fuzzing, and gas optimization |
| **Agent SDK & Framework Adapters** | $4,500 | TypeScript SDK, ElizaOS plugin, LangChain tool bindings, and npm package packaging |
| **Frontend Visualizer & Tooling** | $3,000 | Interactive testnet simulator, Freighter wallet integration, and live event monitoring |
| **Documentation, Video Tutorials & DevRel** | $2,500 | Developer quickstart guides, architecture runbooks, video tutorial, and community support |
| **Total** | **$15,000** | Paid upon milestone delivery according to SCF Activation guidelines |

---

## 7. Community & Ecosystem Impact

1. **New Use Case on Stellar:** Positions Stellar and Soroban as the go-to layer for the burgeoning Autonomous Agent Economy.
2. **Developer Adoption:** Gives AI developers an out-of-the-box payment rail that eliminates the need to build custom wallet management logic.
3. **Transaction Volume:** Every autonomous agent query drives micro-transactions on the Stellar network, increasing on-chain ledger activity and utility.
4. **100% Open Source:** Licensed under MIT, built transparently under [SorobanAgents](https://github.com/SorobanAgents).
