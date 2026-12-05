# Changelog

All notable changes to `@sparkysolutions/agentrail` are documented here.

## Unreleased (Wave #12 / Audit Cleanup)
- Removed experimental/in-memory conceptual pipeline modules (`AgentBeacon`, `AgentCloak`, `AgentCredit`, `AgentDePIN`, `AgentHustle`, `AgentPass`, `AgentSub`, `AgentSurfer`, `AutonomousOrganismKernel`) and placeholder CI workflows to keep the repository strictly focused on verified Soroban contracts, MCP tooling, x402 settlement, and real ecosystem integrations.
- Cleaned `src/cli/mcp-stdio.ts` to expose only verified MCP tools (`agentrail_discover_services`, `agentrail_register_service`, `agentrail_evaluate_spend`, `agentrail_settle_x402_challenge`, `agentrail_swarm_node_status`, `agentrail_inference_escrow_status`, `agentrail_profit_vault_status`, `agentrail_get_oracle_price`, `agentrail_issue_agent_badge`, `agentrail_sentinel_audit`).
- Clarified oracle reference-price behavior and badge metadata wording; added root `SECURITY.md`, `.env.example`, and updated `SCF_ACTIVATION_PROPOSAL.md`.

## v0.2.0 (Soroban Contract Upgrade)
- Upgraded `contracts/agentrail/src/lib.rs` to Soroban SDK `v27.0.2` (`wasm32v1-none`) with real SEP-41 Native XLM SAC `transfer_from` scoped allowances and SHA-256 `Proof-of-Task` escrow custody/refunds (`33` Rust unit tests).
- Deployed `CAXELKBYCZP5TML6X55GW62QUDSPUD74CRJ7FASCA7R44TJGEKF7ZQNQ` on Stellar Testnet and added unified `SorobanContractsClient` (`CACOOQDX...`, `CAYMWEJL...`, `CCZMKHD2...`).

## v0.1.7
- Published `@sparkysolutions/agentrail@0.1.7` on npm with MCP stdio server, `X402Gateway`, Nirium audit trail receipt anchoring, AXIS CLOB DEX validation, and universal AI framework adapters (`OpenAI`, `Gemini`, `ElizaOS`, `LangChain`).
