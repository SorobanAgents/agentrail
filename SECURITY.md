# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **AgentRail Protocol** (Soroban smart contracts, x402 gateway, scoped-allowance enforcement, or TypeScript SDK), please report it privately rather than opening a public issue:

- **GitHub Private Vulnerability Reporting:** Use the **Security -> Advisories -> New draft security advisory** flow on [`SorobanAgents/agentrail`](https://github.com/SorobanAgents/agentrail/security/advisories).
- **Email:** `sparkysolutions10@gmail.com`

Please include a minimal reproduction test case, affected file/contract function, and potential impact. We aim to acknowledge reports within 48 hours.

## Implemented Safeguards

- **Non-Custodial Scoped Allowances:** Agents use ephemeral session keys constrained by `maxStroops`, `validFrom`/`validUntil` epochs, and per-contract authorization checks on Soroban (`contracts/agentrail/src/lib.rs`).
- **Circuit Breaker:** Admin pause flag (`set_paused(true)`) halts allowance spending immediately on-chain.
- **Replay & Slippage Guards:** `X402Gateway` enforces single-use nonce tracking and bounded TTL challenge pruning; `LiveArbitrageExecutor` enforces strict `destMin` slippage bounds via Stellar `PathPaymentStrictSend`.
- **Static Code Audit:** CI runs `npm run security:check` (`scripts/security-audit.mjs`) and `tsc --noEmit` on every pull request.
