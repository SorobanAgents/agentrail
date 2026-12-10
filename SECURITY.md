# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **AgentRail Protocol** (Soroban smart contracts, x402 gateway, scoped-allowance enforcement, or TypeScript SDK), please report it privately rather than opening a public issue:

- **GitHub Private Vulnerability Reporting:** Use the **Security -> Advisories -> New draft security advisory** flow on [`SorobanAgents/agentrail`](https://github.com/SorobanAgents/agentrail/security/advisories).
- **Email:** `sparkysolutions10@gmail.com` *(please prefix subject with `[SECURITY][AgentRail]`)*

Please include a minimal reproduction test case, affected file/contract function, and potential impact.

### Response & Disclosure SLA

| Severity | Initial Ack | Triage & Status Update | Target Fix Window |
| :--- | :--- | :--- | :--- |
| **Critical** (key leak, unauthorized spend, escrow bypass) | Within 24h | Within 48h | Priority patch + coordinated disclosure |
| **High** (replay, cap/TTL bypass, x402 verification flaw) | Within 48h | Within 5 days | Next patch release |
| **Medium / Low** (hardening, DOS, non-critical edge case) | Within 72h | Within 7 days | Scheduled release |

### Scope & Audit Status

- **In Scope:** `contracts/agentrail/src/lib.rs`, `src/lib/scoped-allowance.ts`, `src/lib/x402-gateway.ts`, `src/lib/x402-pipeline.ts`, `src/lib/x402-v2.ts`, `src/lib/conditional-escrow.ts`.
- **Out of Scope:** Third-party RPC nodes, Testnet faucet/friendbot, and social engineering.
- **Audit Status:** **Pre-Audit (Unaudited).** Covered by Rust `cargo test`, TypeScript `vitest` suites, and CI static security checks; an independent third-party smart-contract audit is planned prior to production mainnet treasury custody.

## Implemented Safeguards

- **Non-Custodial Scoped Allowances:** Agents use ephemeral session keys constrained by `maxStroops`, `validFrom`/`validUntil` epochs, and per-contract authorization checks on Soroban (`contracts/agentrail/src/lib.rs`).
- **Circuit Breaker:** Admin pause flag (`set_paused(true)`) halts allowance spending immediately on-chain.
- **Replay & Slippage Guards:** `X402Gateway` enforces single-use nonce tracking and bounded TTL challenge pruning; `LiveArbitrageExecutor` enforces strict `destMin` slippage bounds via Stellar `PathPaymentStrictSend`.
- **Static Code Audit:** CI runs `npm run security:check` (`scripts/security-audit.mjs`) and `tsc --noEmit` on every pull request.
