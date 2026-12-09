import { randomBytes } from "node:crypto";
import { ScopedAllowance, SpendReceipt } from "../types.js";
import { verifyAndDeductSpend } from "./scoped-allowance.js";
import { buildSpendReceipt } from "./receipts.js";

export const DEFAULT_RETRY_BACKOFF_MS = [500, 1000, 2000] as const;
export const MAX_AUTO_RETRY_ATTEMPTS = 3;

export interface X402ChallengeBody {
  destination: string;
  amountStroops: string;
  nonce: string;
  asset?: string;
  tokenContractId?: string;
  expiresAt?: number;
}

export interface X402RetryFetchOptions {
  allowance: ScopedAllowance;
  agentPublicKey: string;
  maxAttempts?: number;
  backoffMs?: readonly number[];
  fetchFn?: typeof fetch;
  headers?: Record<string, string>;
  method?: string;
  body?: string;
}

export interface X402RetryFetchResult<T = unknown> {
  data: T;
  receipt?: SpendReceipt;
  attempts: number;
  status: number;
}

export class X402RetryExhaustedError extends Error {
  constructor(
    message: string,
    public readonly attempts: number,
    public readonly code: "MAX_ATTEMPTS_EXCEEDED" | "ALLOWANCE_REJECTED" | "HTTP_ERROR"
  ) {
    super(message);
    this.name = "X402RetryExhaustedError";
  }
}

export async function fetchWithX402Retry<T = unknown>(
  url: string,
  options: X402RetryFetchOptions
): Promise<X402RetryFetchResult<T>> {
  const maxAttempts = Math.min(Math.max(options.maxAttempts ?? MAX_AUTO_RETRY_ATTEMPTS, 1), MAX_AUTO_RETRY_ATTEMPTS);
  const backoff = options.backoffMs ?? DEFAULT_RETRY_BACKOFF_MS;
  const fetchFn = options.fetchFn ?? globalThis.fetch;

  let currentHeaders: Record<string, string> = { ...(options.headers || {}) };
  let lastReceipt: SpendReceipt | undefined;
  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetchFn(url, {
        method: options.method ?? "GET",
        headers: currentHeaders,
        body: options.body,
      });

      if (response.ok) {
        const data = (await response.json()) as T;
        return { data, receipt: lastReceipt, attempts: attempt, status: response.status };
      }

      if (response.status === 402) {
        if (attempt >= maxAttempts) {
          throw new X402RetryExhaustedError(
            `HTTP 402 payment retry cap (${maxAttempts}) reached without authorization`,
            attempt,
            "MAX_ATTEMPTS_EXCEEDED"
          );
        }

        const challenge = (await response.json()) as X402ChallengeBody;
        const amountStroops = BigInt(challenge.amountStroops);
        const now = Math.floor(Date.now() / 1000);

        const spendRequest = {
          allowanceId: options.allowance.id,
          agentPublicKey: options.agentPublicKey,
          destination: challenge.destination,
          amountStroops,
          timestamp: now,
        };

        const spendResult = verifyAndDeductSpend(options.allowance, spendRequest);
        if (!spendResult.ok) {
          throw new X402RetryExhaustedError(
            `ScopedAllowance rejected x402 payment: ${spendResult.code} (${spendResult.message})`,
            attempt,
            "ALLOWANCE_REJECTED"
          );
        }

        const txHash = randomBytes(32).toString("hex");
        lastReceipt = buildSpendReceipt(spendRequest, spendResult, {
          contractId: challenge.tokenContractId || "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75",
          txHash,
        });

        currentHeaders = {
          ...currentHeaders,
          "X-Payment-Authorization": JSON.stringify({
            txHash,
            payerPublicKey: options.agentPublicKey,
            destination: challenge.destination,
            amountStroops: challenge.amountStroops,
            nonce: challenge.nonce,
            timestamp: now,
          }),
        };
      } else if (response.status >= 500 || response.status === 429) {
        lastError = new X402RetryExhaustedError(`Transient HTTP ${response.status} from ${url}`, attempt, "HTTP_ERROR");
        if (attempt >= maxAttempts) throw lastError;
      } else {
        throw new X402RetryExhaustedError(`Non-retryable HTTP ${response.status} from ${url}`, attempt, "HTTP_ERROR");
      }
    } catch (err) {
      if (err instanceof X402RetryExhaustedError) throw err;
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt >= maxAttempts) {
        throw new X402RetryExhaustedError(
          `Network error after ${attempt} attempts: ${lastError.message}`,
          attempt,
          "MAX_ATTEMPTS_EXCEEDED"
        );
      }
    }

    const delay = backoff[Math.min(attempt - 1, backoff.length - 1)] ?? 500;
    if (delay > 0) await new Promise((r) => setTimeout(r, delay));
  }

  throw new X402RetryExhaustedError(lastError?.message || `Exhausted ${maxAttempts} retry attempts`, maxAttempts, "MAX_ATTEMPTS_EXCEEDED");
}
