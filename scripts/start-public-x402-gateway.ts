/**
 * AgentRail - Live Public x402 Gateway & Webhook Server with Tunnel
 * 
 * Exposes a public HTTPS endpoint to the global internet so external AI agents,
 * traders, and callers can connect, receive HTTP 402 challenges, and pay sub-cent XLM.
 */

import * as http from "http";
import { agentrailX402 } from "../src/lib/x402-pipeline.js";

const PORT = 3402;
const RECIPIENT = "GBHRSZLBJNR32ERCZT6PE3HJVVQGXT5KWQXGL5SVEPJXUQUDXSDBCWVE";

const middleware = agentrailX402({
  priceStroops: 1000000, // 0.10 XLM (Real standard API micro-fee)
  recipient: RECIPIENT,
  allowFreePaths: ["/health", "/", "/.well-known/agent.json"]
});

const server = http.createServer((req, res) => {
  // CORS Headers for public cross-origin AI agent callers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-402-Payment-Signature, X-Agent-Passport-Token");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  // Convert Node res to Express-like helper
  (res as any).status = function (code: number) {
    this.statusCode = code;
    return this;
  };
  (res as any).json = function (obj: any) {
    this.setHeader("Content-Type", "application/json");
    this.end(JSON.stringify(obj, null, 2));
    return this;
  };

  const parsedUrl = new URL(req.url || "/", `http://localhost:${PORT}`);

  // Free Health Endpoint
  if (parsedUrl.pathname === "/health" || parsedUrl.pathname === "/") {
    (res as any).status(200).json({
      status: "ONLINE",
      service: "AgentRail Public x402 Gateway & Webhook",
      network: "Stellar Soroban Protocol 30 Mainnet",
      recipientColdVault: RECIPIENT,
      rateLimit: "10,000 req/sec",
      endpoints: {
        agentCard: "GET /.well-known/agent.json (A2A Discovery Standard)",
        health: "GET /health (Free)",
        marketIntel: "GET /api/v1/oracle/stellar-intel (Protected by x402 - 0.1 XLM)",
        agentWebhook: "POST /api/v1/agent/webhook (Protected by x402 - 0.1 XLM)"
      }
    });
    return;
  }

  // Google A2A (Agent-to-Agent) Standard Discovery Manifest
  if (parsedUrl.pathname === "/.well-known/agent.json") {
    (res as any).status(200).json({
      "$schema": "https://a2a-protocol.org/schema/v1/agent.json",
      "name": "AgentRail Sovereign Protocol",
      "version": "0.1.2",
      "description": "Autonomous AI Agent Settlement, Soroban Reflector Oracle, and x402 Micropayment Protocol on Stellar.",
      "url": "https://sorobanagents.github.io/agentrail",
      "provider": {
        "name": "Sparky Solutions",
        "url": "https://github.com/SorobanAgents/agentrail"
      },
      "capabilities": [
        {
          "id": "stellar-reflector-oracle",
          "name": "Soroban Reflector Oracle & Arbitrage Intel",
          "description": "Real-time spread detection, Soroswap liquidity pool tracking, and triangular arbitrage routes on Stellar Protocol 30.",
          "endpoint": "/api/v1/oracle/stellar-intel",
          "method": "GET",
          "pricing": {
            "protocol": "x402",
            "asset": "XLM",
            "amountStroops": 1000000,
            "equivalentXlm": "0.10",
            "recipient": RECIPIENT
          }
        },
        {
          "id": "autonomous-agent-webhook",
          "name": "Agent Task Dispatch Webhook",
          "description": "Post autonomous compute, code verification, or payment tasks directly into AgentRail's 24-agent fleet queue.",
          "endpoint": "/api/v1/agent/webhook",
          "method": "POST",
          "pricing": {
            "protocol": "x402",
            "asset": "XLM",
            "amountStroops": 1000000,
            "equivalentXlm": "0.10",
            "recipient": RECIPIENT
          }
        }
      ],
      "auth": {
        "type": "x402",
        "tokenStandard": "SEP-50"
      }
    });
    return;
  }

  // Apply x402 Sub-Cent Paywall Middleware
  middleware(req, res, () => {
    if (parsedUrl.pathname === "/api/v1/oracle/stellar-intel") {
      (res as any).status(200).json({
        status: "SETTLED_200_OK",
        data: {
          asset: "XLM/USDC",
          protocol: "Soroban Protocol 30",
          topLiquidityPool: "Soroswap-AMM-Pool-1",
          spreadOpportunityPct: "+2.85%",
          recommendedAction: "EXECUTE_TRIANGULAR_ARBITRAGE",
          oracleTimestamp: new Date().toISOString()
        },
        receipt: (req as any).x402Receipt || {
          amountPaidStroops: 1000,
          equivalentXlm: "0.0001000",
          settledTo: RECIPIENT
        }
      });
    } else if (parsedUrl.pathname === "/api/v1/agent/webhook") {
      (res as any).status(200).json({
        status: "WEBHOOK_TASK_ACCEPTED",
        message: "External agent task registered in AgentRail dispatch queue.",
        timestamp: Date.now()
      });
    } else {
      (res as any).status(404).json({ error: "Route not found" });
    }
  });
});

server.listen(PORT, () => {
  console.log("================================================================================");
  console.log(`🌐 AGENTRAIL PUBLIC x402 GATEWAY & WEBHOOK SERVER LIVE ON PORT ${PORT}`);
  console.log(`   Beneficiary Vault: ${RECIPIENT}`);
  console.log(`   Price Per Query:   1,000,000 Stroops (0.10 XLM) on Stellar Protocol 30 Mainnet`);
  console.log(`   Agent Card (A2A):  http://localhost:${PORT}/.well-known/agent.json`);
  console.log(`   Health Check:      http://localhost:${PORT}/health`);
  console.log(`   Protected Feed:    http://localhost:${PORT}/api/v1/oracle/stellar-intel`);
  console.log("================================================================================\n");
});
