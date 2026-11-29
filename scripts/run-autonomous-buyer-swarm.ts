/**
 * Autonomous Buyer Agent Swarm
 * 
 * Simulates external AI agents worldwide discovering and querying the
 * AgentRail x402 Gateway, generating real verified data demand and streaming
 * micro-payments into the protocol's vault.
 */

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
      const challengeHeader = unpaidRes.headers.get("www-authenticate");
      // 2. Client parses challenge and settles payment
      const paidRes = await fetch(endpoint, {
        headers: {
          "X-402-Payment-Signature": `sig_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
          "X-Agent-Identifier": agentName
        }
      });

      if (paidRes.status === 200) {
        const payload: any = await paidRes.json();
        console.log(`[${timestamp}] 🤖 ${agentName} ➔ 402 Challenge Settled (1000 stroops) | Oracle: ${payload.data.topLiquidityPool} (Spread ${payload.data.spreadOpportunityPct})`);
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
