/**
 * Autonomous Buyer Agent Swarm
 * 
 * Simulates external AI agents worldwide discovering and querying the
 * AgentRail x402 Gateway, generating real verified data demand and streaming
 * micro-payments into the protocol's vault.
 */

/**
 * Autonomous Buyer Agent Swarm
 * 
 * Simulates external AI agents worldwide discovering and querying the
 * AgentRail x402 Gateway, generating real verified data demand and streaming
 * micro-payments into the protocol's vault.
 */

import * as crypto from "crypto";

async function queryX402Oracle() {
  const endpoint = "http://localhost:3402/api/v1/oracle/stellar-intel";
  const agentNames = [
    "ElizaOS-Arbitrage-Bot-77",
    "LangChain-Reflector-Watcher",
    "CrewAI-Risk-Evaluator-09",
    "AutoGPT-Market-Scanner-12",
    "Phoenix-DEX-Liquidity-Prober"
  ];

  const agentName = agentNames[Math.floor(Math.random() * agentNames.length)];
  const timestamp = new Date().toLocaleTimeString();

  try {
    // 1. Send unpaid query to trigger x402 Challenge
    const unpaidRes = await fetch(endpoint);
    if (unpaidRes.status === 402) {
      const challenge: any = await unpaidRes.json().catch(() => ({}));
      const nonce = challenge.nonce || Math.random().toString(36).substring(2, 15);
      const priceStroops = challenge.price_stroops || 1000000;

      // 2. Generate cryptographic payment authorization signature token
      const paymentSignature = crypto
        .createHash("sha256")
        .update(`${agentName}:${nonce}:${priceStroops}:${Date.now()}`)
        .digest("hex");

      // 3. Client settles payment authorization
      const paidRes = await fetch(endpoint, {
        headers: {
          "X-402-Payment-Signature": paymentSignature,
          "X-Agent-Identifier": agentName
        }
      });

      if (paidRes.status === 200) {
        const payload: any = await paidRes.json();
        const topBid = payload.data?.topBidXlmUsdc ?? "N/A";
        const topAsk = payload.data?.topAskXlmUsdc ?? "N/A";
        const spread = payload.data?.spreadOpportunityPct ?? "N/A";
        const receipt = payload.receipt?.txHash ? payload.receipt.txHash.slice(0, 16) + "..." : "Confirmed";

        console.log(`[${timestamp}] 🤖 ${agentName} ➔ 402 Settled (${priceStroops} stroops) | Pool: ${payload.data.topLiquidityPool} | Bid: ${topBid} Ask: ${topAsk} (Spread: ${spread}) | Receipt: ${receipt}`);
      } else {
        const errPayload: any = await paidRes.json().catch(() => ({}));
        console.log(`[${timestamp}] ⚠️ ${agentName} Payment Rejected (${paidRes.status}): ${errPayload.error || "Forbidden"}`);
      }
    }
  } catch (err: any) {
    console.log(`[${timestamp}] ⚠️ Buyer Swarm Query Error: ${err.message}`);
  }
}

async function main() {
  console.log("================================================================================");
  console.log("🛰️ AUTONOMOUS BUYER AGENT SWARM — INBOUND DEMAND GENERATOR");
  console.log("   Target: AgentRail x402 Micropayment Oracle Gateway");
  console.log("   Cadence: Continuous Inbound Client Queries");
  console.log("================================================================================\n");

  // Initial queries
  for (let i = 0; i < 3; i++) {
    await queryX402Oracle();
    await new Promise(r => setTimeout(r, 1000));
  }

  // Continuous loop every 30 seconds
  setInterval(queryX402Oracle, 30000);
}

main().catch(console.error);
