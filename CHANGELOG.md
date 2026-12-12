# Changelog

All notable changes to `@sparkysolutions/agentrail` are documented here.

## Unreleased
- **Pipeline spend receipts on by default (`src/cli/pipeline.ts`, #122):** `executeOnChainPipelineSpend` anchors a receipt after every settled spend unless `AGENTRAIL_RECEIPTS=0` or `anchorReceiptFlag: false`. Fail-open: receipt build and anchoring run after settlement in their own guard, so a failure or timeout never turns a settled spend into `ok: false` (before, a receipt build error inside the settlement `try` could). Under `CI` or `VITEST` the live node is never called. Default node follows `network` (mainnet node for `public`, was always testnet). New `resolveReceiptGate` and `receiptSkipped` result field.

## v0.2.1 (Testnet Re-Deploy & Security Hardening)
- **Hardened Stellar Testnet Contract:** Deployed [`CCRNWAZWLVNPNAZXQNKGUTQC7NYZXSBTAQWDI65WCRDS4APVUHZO2BXL`](https://stellar.expert/explorer/testnet/contract/CCRNWAZWLVNPNAZXQNKGUTQC7NYZXSBTAQWDI65WCRDS4APVUHZO2BXL) (`35.71 KB`, WASM SHA-256 `4c8aad6d14cd149efc385995afe1e7fb3a309c1e9918e19d47a744e66941b92a`, init tx `4ae0621ebe138269a78b722f4b7da2b2a25b89a7fbb1741f593aaffcfd9d6672`) and updated `SOROBAN_TESTNET_CONTRACTS.vaultV2`.
- **Smart Contract Security Hardening (`contracts/agentrail/src/lib.rs`, `AR-01`–`AR-11`):**
  - `AR-01`: Bound `TaskEscrow` to `assigned_worker` at lock time and enforced `worker == escrow.assigned_worker` + `assigned_worker.require_auth()` on release to prevent proof front-running.
  - `AR-02`: Prevented `grant_allowance` from overwriting existing records (`AllowanceAlreadyExists`); added `update_allowance` preserving `spent_stroops` with `AllowanceBelowSpent` guard.
  - `AR-03`: Added `allowed_destination: Option<Address>` and `per_tx_limit` to `ScopedAllowance` via `grant_scoped_allowance` (`DestinationNotAllowed`, `PerTxLimitExceeded`).
  - `AR-04`: Added `extend_ttl` (`bump_instance` / `bump_persistent`) across allowance and escrow writes.
  - `AR-05`: Enforced `admin.require_auth()` in `initialize`.
  - `AR-06`–`AR-10`: Documented intentional emergency-pause refund availability, added checked fee arithmetic (`ArithmeticOverflow`), past-expiry rejection on grant/update, `timestamp == deadline` boundary tests, and richer spend/escrow event fields (`remaining_stroops`).
  - `AR-11`: Added explicit `mock_auths` negative authorization tests without `mock_all_auths()`.
- **@x402/stellar v2 Interoperability (`src/lib/x402-v2.ts`):** Added native `payment-required` / `Payment-Signature` helpers and `STELLAR_USDC_SAC` constants (`stellar:pubnet` & `stellar:testnet`).
- Removed experimental/in-memory conceptual pipeline modules (`AgentBeacon`, `AgentCloak`, `AgentCredit`, `AgentDePIN`, `AgentHustle`, `AgentPass`, `AgentSub`, `AgentSurfer`, `AutonomousOrganismKernel`) and placeholder CI workflows to keep the repository strictly focused on verified Soroban contracts, MCP tooling, x402 settlement, and real ecosystem integrations.
- Cleaned `src/cli/mcp-stdio.ts` to expose only verified MCP tools (`agentrail_discover_services`, `agentrail_register_service`, `agentrail_evaluate_spend`, `agentrail_settle_x402_challenge`, `agentrail_swarm_node_status`, `agentrail_inference_escrow_status`, `agentrail_profit_vault_status`, `agentrail_get_oracle_price`, `agentrail_issue_agent_badge`, `agentrail_sentinel_audit`).
- Clarified oracle reference-price behavior and badge metadata wording; added root `SECURITY.md`, `.env.example`, and updated `SCF_ACTIVATION_PROPOSAL.md`.

## v0.2.0 (Soroban Contract Upgrade)
- Upgraded `contracts/agentrail/src/lib.rs` to Soroban SDK `v27.0.2` (`wasm32v1-none`) with real SEP-41 Native XLM SAC `transfer_from` scoped allowances and SHA-256 `Proof-of-Task` escrow custody/refunds (`33` Rust unit tests).
- Deployed `CAXELKBYCZP5TML6X55GW62QUDSPUD74CRJ7FASCA7R44TJGEKF7ZQNQ` on Stellar Testnet and added unified `SorobanContractsClient` (`CACOOQDX...`, `CAYMWEJL...`, `CCZMKHD2...`).

## v0.1.7
- Published `@sparkysolutions/agentrail@0.1.7` on npm with MCP stdio server, `X402Gateway`, Nirium audit trail receipt anchoring, AXIS CLOB DEX validation, and universal AI framework adapters (`OpenAI`, `Gemini`, `ElizaOS`, `LangChain`).
