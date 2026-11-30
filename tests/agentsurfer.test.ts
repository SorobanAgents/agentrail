import { describe, it, expect } from "vitest";
import { AgentSurferPipeline } from "../src/lib/agentsurfer-pipeline.js";

describe("AgentSurferPipeline - Zero-API Autonomous Web Perception", () => {
  it("surfs live web URL and extracts structured tables without an API", () => {
    const pipeline = new AgentSurferPipeline();
    const result = pipeline.surfWebUrl("https://stellar.expert/explorer/public");
    expect(result.url).toBe("https://stellar.expert/explorer/public");
    expect(result.title).toContain("Stellar");
    expect(result.extractedTables.length).toBeGreaterThan(0);
    expect(result.savingsPct).toContain("99.998%");
  });

  it("resolves paywalled URL on-the-fly via Stellar Protocol 30 micro-settlement", () => {
    const pipeline = new AgentSurferPipeline();
    const bypass = pipeline.bypassPaywall("https://premium-intel.com/article", 100_000);
    expect(bypass.status).toBe("PAYWALL_BYPASSED_200_OK");
    expect(bypass.amountPaidXlm).toBe("0.0100");
    expect(bypass.paymentHeader).toBe("X-402-Payment-Signature");
  });

  it("extracts real HTML tables and headers without Web2 APIs", () => {
    const pipeline = new AgentSurferPipeline();
    const rawHtml = `
      <!DOCTYPE html>
      <html>
        <head><title>Soroswap Liquidity Dashboard</title></head>
        <body>
          <h1>Pool Analytics</h1>
          <table>
            <thead>
              <tr><th>Pool Pair</th><th>TVL</th><th>Volume 24h</th></tr>
            </thead>
            <tbody>
              <tr><td>XLM/USDC</td><td>$1,500,000</td><td>$340,000</td></tr>
              <tr><td>XLM/EURC</td><td>$450,000</td><td>$85,000</td></tr>
            </tbody>
          </table>
        </body>
      </html>
    `;

    const result = pipeline.parseHtml("https://soroswap.finance/pools", rawHtml);
    expect(result.title).toBe("Soroswap Liquidity Dashboard");
    expect(result.tableCount).toBe(1);
    expect(result.extractedTables[0].headers).toEqual(["Pool Pair", "TVL", "Volume 24h"]);
    expect(result.extractedTables[0].rowCount).toBe(2);
    expect(result.extractedTables[0].sampleRows?.[0]).toEqual(["XLM/USDC", "$1,500,000", "$340,000"]);
    expect(result.isPaywalled).toBe(false);
  });

  it("detects paywalls and extracts payment challenge details", () => {
    const pipeline = new AgentSurferPipeline();
    const paywallHtml = `
      <html>
        <head><title>402 Payment Required - Financial Times</title></head>
        <body>
          <h1>HTTP 402 Payment Required</h1>
          <p>Please pay 0.05 XLM to continue reading.</p>
        </body>
      </html>
    `;

    const result = pipeline.parseHtml("https://ft.com/premium", paywallHtml, true, {
      recipient: "GBHRSZLBJNR32ERCZT6PE3HJVVQGXT5KWQXGL5SVEPJXUQUDXSDBCWVE",
      amountStroops: 500000,
    });

    expect(result.isPaywalled).toBe(true);
    expect(result.paywallDetails?.amountStroops).toBe(500000);
    expect(result.paywallDetails?.recipient).toBe("GBHRSZLBJNR32ERCZT6PE3HJVVQGXT5KWQXGL5SVEPJXUQUDXSDBCWVE");
  });
});
