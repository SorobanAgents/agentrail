/**
 * AgentRail: Sovereign Autonomous Organism Kernel (Russell & Norvig Closed-Loop Daemon)
 * 
 * Demonstrates a complete AGI/AI Agent Closed-Loop cycle:
 * 1. SENSE: Live Horizon RPC balance and DEX orderbook spread
 * 2. ORIENT: Assess survival reserves vs growth opportunities
 * 3. DECIDE: Formulate execution plan using Utility Function U(s)
 * 4. ACT: Execute real transactions, DOM scraping, or x402 data monetization
 * 5. CRITIQUE: Evaluate outcome vs expectations and adapt strategy weights
 * 6. MEMORIZE: Persist episodic experience and learned lessons
 */

import { AutonomousOrganismKernel, OrganismCycleReport } from "../src/lib/agent-cognitive-core.js";

const AGENT_ADDRESS = "GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY";

async function main() {
  const isContinuous = process.argv.includes("--continuous");
  const isLiveExecution = process.argv.includes("--live-execution");

  console.log("================================================================================");
  console.log("🧬 AGENTRAIL: SOVEREIGN AUTONOMOUS ORGANISM DAEMON (AIMA KERNEL)");
  console.log(`   Commander Address: ${AGENT_ADDRESS}`);
  console.log(`   Execution Mode:    ${isLiveExecution ? "🔥 LIVE ON-CHAIN ATOMIC ARBITRAGE (MAINNET)" : "👁️  SCOUT READ-ONLY MODE"}`);
  console.log("   Architecture:      Russell & Norvig Closed-Loop Learning Agent");
  console.log("   Sensors:           Stellar Horizon RPC + Real DOM Perception");
  console.log("   Actuators:         SEP-50 / x402 / DEX PathPaymentStrictSend");
  console.log("   Cognitive Engine:  Episodic Memory + Goal Planner + Critic Reinforcement");
  console.log("================================================================================\n");

  const organism = new AutonomousOrganismKernel(AGENT_ADDRESS, undefined, {
    enabled: isLiveExecution,
    maxMicroTradeXlm: 0.20,
    minReserveXlm: 1.50,
    minNetProfitBps: 5, // Safe fee-covering hurdle: 5 bps (+1000 stroops gross / +900 stroops net after fee)
  });

  const targetCycles = isContinuous ? Infinity : 3;

  let cycle = 0;

  console.log("▶️  Executing Autonomous Cognitive Deliberation Cycles...\n");

  const runSingleCycle = async () => {
    cycle += 1;
    const report: OrganismCycleReport = await organism.executeCognitiveCycle();

    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`🔄 [CYCLE #${report.cycleNumber}] ${report.timestamp}`);
    console.log(`   • Live Wallet Balance:   ${report.liveBalanceXlm} XLM`);
    console.log(`   • Goal Formulated:       ${report.goal.type} (Target: +${(report.goal.targetGrowthStroops / 10_000_000).toFixed(4)} XLM)`);
    console.log(`   • Layer 0 Reflex Active: ${report.layer0ReflexActive ? "🚨 YES (Brooks Subsumption Triggered)" : "NO (Deliberative Mode)"}`);
    console.log(`   • Strategy Chosen:       ${report.chosenSector} (Utility: ${report.utilityScore} | Exploratory: ${report.isExploratory ? "🔬 YES (Sutton ε-Greedy)" : "NO (Exploitation)"})`);
    console.log(`   • Yield Harvested:       ${(report.earnedStroopsThisCycle / 10_000_000).toFixed(4)} XLM`);

    if (report.liveExecution) {
      if (report.liveExecution.executed) {
        console.log(`   ⚡ LIVE ON-CHAIN ARBITRAGE EXECUTED & SETTLED:`);
        console.log(`      • Tx Hash:            https://stellar.expert/explorer/public/tx/${report.liveExecution.txHash}`);
        console.log(`      • Ledger:             ${report.liveExecution.ledger}`);
        console.log(`      • Sent / Received:    ${report.liveExecution.sendAmountXlm} XLM / ${report.liveExecution.receivedAmountXlm} XLM`);
        console.log(`      • Net Settled Profit: +${report.liveExecution.netProfitXlm} XLM (+${report.liveExecution.netProfitStroops} stroops)`);
      } else {
        console.log(`   🛡️  Live Execution Status: ${report.liveExecution.status}`);
        console.log(`      • Reason:             ${report.liveExecution.reason || "Zero loss safeguard active"}`);
      }
    }

    console.log(`   • Critic Verdict:        ${report.criticVerdict}`);
    console.log(`   • Critic Lesson:         ${report.criticLesson}`);
    console.log(`   • Adapted Policy Weights:`);
    for (const [sec, wt] of Object.entries(report.updatedStrategyWeights)) {
      console.log(`     - ${sec.padEnd(12)}: ${wt.toFixed(3)}`);
    }
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

    if (cycle >= targetCycles) {
      console.log("✅ Autonomous Cognitive Cycles Completed Successfully.");
      console.log("   Episodic memory and learned policy weights saved to disk.\n");
      process.exit(0);
    }
  };

  // Run initial cycle
  await runSingleCycle();

  if (isContinuous) {
    organism.startAutonomousDaemon(15000, (report) => {
      const stats = organism.getLiveExecutor().getStats();
      const liveInfo = stats.enabled
        ? ` | Live Trades: ${stats.totalTradesProfitable}/${stats.totalTradesExecuted} (Net: ${stats.cumulativeNetProfitXlm} XLM)`
        : "";
      console.log(`[DAEMON HEARTBEAT] Cycle #${report.cycleNumber} | Sector: ${report.chosenSector} | Balance: ${report.liveBalanceXlm} XLM | Verdict: ${report.criticVerdict}${liveInfo}`);
      if (report.liveExecution?.txHash) {
        console.log(`   ⚡ ON-CHAIN SETTLED TX: https://stellar.expert/explorer/public/tx/${report.liveExecution.txHash} (Net: +${report.liveExecution.netProfitXlm} XLM)`);
      }
    });
  } else {
    for (let i = 1; i < targetCycles; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      await runSingleCycle();
    }
  }
}

main().catch((err) => {
  console.error("❌ Autonomous Organism Failure:", err);
  process.exit(1);
});
