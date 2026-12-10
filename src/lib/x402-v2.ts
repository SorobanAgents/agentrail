/**
 * `@x402/stellar` v2 wire-format helpers for AgentRail interoperability
 * with Stellar x402 v2 facilitators (e.g. Rumble Fish `stellar-x402`, ROZO `mpp-router`).
 */

export type StellarCaip2Network = "stellar:pubnet" | "stellar:testnet";

/**
 * Canonical Circle USDC Soroban Asset Contract (SAC) addresses per Stellar CAIP-2 network.
 */
export const STELLAR_USDC_SAC: Record<StellarCaip2Network, string> = {
  "stellar:pubnet": "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75",
  "stellar:testnet": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
};

export interface X402V2Requirement {
  scheme: string;
  network: string;
  amount: string;
  asset: string;
  payTo: string;
  maxTimeoutSeconds: number;
  extra?: {
    areFeesSponsored?: boolean;
    [key: string]: unknown;
  };
}

export interface X402V2Challenge {
  x402Version: number;
  error?: string;
  resource?: {
    url: string;
    description?: string;
    mimeType?: string;
  };
  accepts: X402V2Requirement[];
  extensions?: Record<string, unknown>;
}

export interface X402V2PaymentPayload {
  x402Version: number;
  accepted: X402V2Requirement;
  payload: {
    transaction: string;
  };
}

/**
 * Decode a base64-encoded `payment-required` HTTP 402 header into an `X402V2Challenge`.
 */
export function parseX402PaymentRequired(headerValue: string): X402V2Challenge {
  const trimmed = headerValue.trim();
  if (!trimmed) {
    throw new Error("Empty payment-required header");
  }
  const decoded = Buffer.from(trimmed, "base64").toString("utf8");
  const parsed = JSON.parse(decoded) as Partial<X402V2Challenge>;
  if (
    typeof parsed?.x402Version !== "number" ||
    parsed.x402Version < 2 ||
    !Array.isArray(parsed.accepts) ||
    parsed.accepts.length === 0
  ) {
    throw new Error("Invalid x402 v2 payment-required challenge");
  }
  return parsed as X402V2Challenge;
}

/**
 * Select the first Stellar `exact` payment requirement, optionally pinned to a CAIP-2 network.
 */
export function selectStellarExactRequirement(
  challenge: X402V2Challenge,
  network?: StellarCaip2Network,
): X402V2Requirement | null {
  return (
    challenge.accepts.find(
      (req) =>
        req.scheme === "exact" &&
        (network ? req.network === network : req.network.startsWith("stellar:")),
    ) ?? null
  );
}

/**
 * Encode an x402 v2 `Payment-Signature` header value from a selected requirement and signed XDR.
 */
export function encodeX402PaymentSignature(
  requirement: X402V2Requirement,
  transactionXdr: string,
  x402Version = 2,
): string {
  const payload: X402V2PaymentPayload = {
    x402Version,
    accepted: requirement,
    payload: { transaction: transactionXdr },
  };
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
}

/**
 * Determine whether an x402 v2 paid response is settled based on status and `X-Payment-Settle-Status`.
 */
export function isX402V2Settled(
  httpStatus: number,
  settleStatusHeader?: string | null,
): boolean {
  if (settleStatusHeader === "failed") return false;
  if (settleStatusHeader === "settled") return true;
  return httpStatus >= 200 && httpStatus < 300;
}
