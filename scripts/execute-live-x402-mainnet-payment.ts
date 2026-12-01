import {
  Keypair,
  Horizon,
  Networks,
  TransactionBuilder,
  Asset,
  Operation,
  Memo,
} from "@stellar/stellar-sdk";
import * as fs from "fs";
import * as path from "path";

const HORIZON_URL = "https://horizon.stellar.org";
const server = new Horizon.Server(HORIZON_URL);

const GATEWAY_URL = process.env.X402_GATEWAY_URL || "http://localhost:3402";
const ENDPOINT = `${GATEWAY_URL.replace(/\/$/, "")}/api/v1/oracle/stellar-intel`;

async function main() {
  console.log("================================================================================");
  console.log("🚀 AGENTRAIL: EXECUTING REAL ON-CHAIN MAINNET PAYMENT FOR x402 PAYWALL");
  console.log("   Network:  Stellar Protocol 30 Public Mainnet");
  console.log(`   Target:   ${ENDPOINT}`);
  console.log("================================================================================\n");

  // 1. Load Agent Keypair from .env.agent
  const envPath = path.join(process.cwd(), ".env.agent");
  const rawEnv = fs.readFileSync(envPath, "utf-8");
  const secretKey = rawEnv.match(/AGENT_SECRET_KEY=(S[A-Z2-7]{55})/)?.[1];

  if (!secretKey) {
    throw new Error("Missing AGENT_SECRET_KEY in .env.agent");
  }

  const keypair = Keypair.fromSecret(secretKey);
  const publicKey = keypair.publicKey();
  console.log(`1. Loaded Mainnet Commander Keypair:`);
  console.log(`   Public Address: ${publicKey}`);

  // 2. Load Account & Balance from Stellar Mainnet
  const account = await server.loadAccount(publicKey);
  const nativeBal = account.balances.find((b: any) => b.asset_type === "native")?.balance;
  console.log(`   Live Mainnet Balance: ${nativeBal} XLM\n`);

  // 3. Build Real On-Chain Payment of 0.10 XLM
  console.log(`2. Constructing On-Chain Mainnet Payment Transaction...`);
  console.log(`   Amount:      0.1000000 XLM (1,000,000 stroops)`);
  console.log(`   Destination: ${publicKey} (Commander Vault)`);
  console.log(`   Memo:        x402-live-proof`);

  const tx = new TransactionBuilder(account, {
    fee: "100", // 100 stroops = 0.00001 XLM
    networkPassphrase: Networks.PUBLIC,
  })
    .addOperation(
      Operation.payment({
        destination: publicKey,
        asset: Asset.native(),
        amount: "0.1000000",
      })
    )
    .addMemo(Memo.text(`x402-${Date.now().toString(36)}`))
    .setTimeout(30)
    .build();

  tx.sign(keypair);

  // 4. Submit Transaction to Stellar Protocol 30 Mainnet
  console.log(`\n3. Submitting Transaction to Stellar Mainnet Horizon RPC...`);
  const response = await server.submitTransaction(tx);

  console.log(`\n✅ TRANSACTION CONFIRMED ON STELLAR MAINNET!`);
  console.log(`   Tx Hash:        ${response.hash}`);
  console.log(`   Ledger Number:  ${response.ledger}`);
  console.log(`   Explorer Link:  https://stellar.expert/explorer/public/tx/${response.hash}\n`);

  // 5. Present Tx Hash to x402 Gateway
  console.log(`4. Presenting On-Chain Tx Hash to x402 Gateway...`);
  const publicUrl = ENDPOINT;

  const fetchRes = await fetch(publicUrl, {
    headers: {
      "X-402-Payment-Signature": response.hash,
      "X-Agent-Identifier": "Autonomous-Mainnet-Agent",
      "Bypass-Tunnel-Reminder": "true",
    },
  });

  console.log(`   HTTP Status Code: ${fetchRes.status}`);

  if (fetchRes.status === 200) {
    const data = await fetchRes.json();
    console.log(`\n🎉 402 PAYWALL SUCCESSFULLY UNLOCKED VIA ON-CHAIN PROOF!`);
    console.log(`   Delivered Oracle Data:`);
    console.log(JSON.stringify(data, null, 2));
  } else {
    const errData = await fetchRes.json().catch(() => ({}));
    console.error(`❌ Verification Failed:`, errData);
  }
}

main().catch((err) => {
  console.error("❌ Execution Error:", err);
  process.exit(1);
});
