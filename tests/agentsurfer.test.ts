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
});
