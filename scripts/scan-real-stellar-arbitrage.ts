import { Horizon, Asset } from "@stellar/stellar-sdk";

const HORIZON_URL = "https://horizon.stellar.org";
const server = new Horizon.Server(HORIZON_URL);

async function main() {
  console.log("================================================================================");
  console.log("🔍 STELLAR PROTOCOL 30 REAL DEX ARBITRAGE & SPREAD SCANNER");
  console.log("   Network: Stellar Public Mainnet");
  console.log("================================================================================\n");

  const xlm = Asset.native();
  const usdc = new Asset("USDC", "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN");

  console.log("1. Fetching XLM/USDC Orderbook Depth...");
  const ob = await server.orderbook(xlm, usdc).call();
  const topBid = ob.bids[0]; // Buyers willing to buy XLM
  const topAsk = ob.asks[0]; // Sellers willing to sell XLM

  console.log(`   Top Bid: ${topBid ? topBid.price + ' USDC/XLM (' + topBid.amount + ' XLM)' : 'None'}`);
  console.log(`   Top Ask: ${topAsk ? topAsk.price + ' USDC/XLM (' + topAsk.amount + ' XLM)' : 'None'}`);

  if (topBid && topAsk) {
    const spread = (parseFloat(topAsk.price) - parseFloat(topBid.price)) / parseFloat(topBid.price);
    console.log(`   DEX Spread: ${(spread * 100).toFixed(4)}%\n`);
  }

  console.log("2. Scanning Circular Strict-Send Paths for XLM -> [Asset] -> XLM...");
  // Test sending 0.5 XLM to see what comes back
  const sendAmount = "0.5";
  try {
    const pathResult = await server.strictSendPaths(xlm, sendAmount, [xlm]).call();
    console.log(`   Paths Found: ${pathResult.records.length}`);
    let bestPath = null;
    let maxReturn = 0;

    for (const record of pathResult.records) {
      const returnAmount = parseFloat(record.destination_amount);
      const intermediate = record.path.map((p: any) => p.asset_code || "XLM").join(" -> ");
      console.log(`   • Route via [${intermediate}]: In ${sendAmount} XLM ➔ Out ${returnAmount.toFixed(7)} XLM`);
      if (returnAmount > maxReturn) {
        maxReturn = returnAmount;
        bestPath = record;
      }
    }

    if (maxReturn > parseFloat(sendAmount)) {
      const netProfit = maxReturn - parseFloat(sendAmount);
      console.log(`\n🎉 PROFITABLE OPPORTUNITY DETECTED!`);
      console.log(`   Net Profit: +${netProfit.toFixed(7)} XLM (${((netProfit / parseFloat(sendAmount)) * 100).toFixed(4)}%)`);
    } else {
      console.log(`\n⚖️ Market is in Equilibrium. Highest return: ${maxReturn.toFixed(7)} XLM (Spread gap: ${(parseFloat(sendAmount) - maxReturn).toFixed(7)} XLM)`);
    }
  } catch (err: any) {
    console.error("   Error querying paths:", err.message);
  }
}

main().catch(console.error);
