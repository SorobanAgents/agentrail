import { describe, it, expect } from "vitest";
import {
  STELLAR_USDC_SAC,
  parseX402PaymentRequired,
  selectStellarExactRequirement,
  encodeX402PaymentSignature,
  isX402V2Settled,
  agentrailX402,
} from "../src/index.js";

describe("x402 v2 (@x402/stellar) interoperability", () => {
  it("parses Rumble Fish stellar-x402 payment-required challenge and encodes Payment-Signature", () => {
    const challengeJson = {
      x402Version: 2,
      error: "Payment required",
      resource: {
        url: "https://prices-api.sorobanscan.com/x402/v1/assets/XLM/price",
        mimeType: "application/json",
      },
      accepts: [
        {
          scheme: "exact",
          network: "stellar:testnet",
          amount: "10000",
          asset: STELLAR_USDC_SAC["stellar:testnet"],
          payTo: "GCH5WHIRNCHA2J23YDM2O2SYDBCAHUJ6YKTLM74FEI7DV4IOJR4N5WEN",
          maxTimeoutSeconds: 300,
          extra: { areFeesSponsored: true },
        },
      ],
    };

    const header = Buffer.from(JSON.stringify(challengeJson), "utf8").toString("base64");
    const parsed = parseX402PaymentRequired(header);

    expect(parsed.x402Version).toBe(2);
    const req = selectStellarExactRequirement(parsed, "stellar:testnet");
    expect(req).not.toBeNull();
    expect(req?.asset).toBe("CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA");
    expect(req?.extra?.areFeesSponsored).toBe(true);
    expect(selectStellarExactRequirement(parsed, "stellar:pubnet")).toBeNull();

    const sigHeader = encodeX402PaymentSignature(req!, "AAAA_TEST_XDR");
    const decodedSig = JSON.parse(Buffer.from(sigHeader, "base64").toString("utf8"));
    expect(decodedSig.x402Version).toBe(2);
    expect(decodedSig.accepted.payTo).toBe(req?.payTo);
    expect(decodedSig.payload.transaction).toBe("AAAA_TEST_XDR");
  });

  it("evaluates settlement status strictly using 2xx and X-Payment-Settle-Status", () => {
    expect(isX402V2Settled(200, null)).toBe(true);
    expect(isX402V2Settled(201, "settled")).toBe(true);
    expect(isX402V2Settled(500, null)).toBe(false);
    expect(isX402V2Settled(402, null)).toBe(false);
    expect(isX402V2Settled(200, "failed")).toBe(false);
  });

  it("advertises Payment-Signature in CORS preflight on agentrailX402", async () => {
    const mw = agentrailX402({ priceStroops: 10000 });
    const headers: Record<string, string> = {};
    const res = {
      statusCode: 0,
      setHeader: (k: string, v: string) => {
        headers[k] = v;
      },
      end: () => {},
    };

    await mw({ method: "OPTIONS", headers: {}, url: "/v1/price" }, res, () => {});

    expect(res.statusCode).toBe(204);
    expect(headers["Access-Control-Allow-Headers"]).toContain("Payment-Signature");
  });
});
