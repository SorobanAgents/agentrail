export type TxStatus = 'PENDING' | 'NOT_FOUND' | 'SUCCESS' | 'FAILED';

export interface TxPollResult {
  status: TxStatus;
  ledger?: number;
  txHash: string;
  errorResultXdr?: string;
}

export interface PollerOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  jitterRatio?: number;
  random?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export function computeBackoffWithJitter(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  jitterRatio: number,
  random: () => number,
): number {
  const exp = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.max(0, attempt - 1)));
  const spread = exp * jitterRatio;
  const delta = (random() * 2 - 1) * spread;
  return Math.max(1, Math.round(exp + delta));
}

export async function pollSorobanTransaction(
  txHash: string,
  getTransaction: (hash: string) => Promise<TxPollResult>,
  options: PollerOptions = {},
): Promise<{ result: TxPollResult; attempts: number; delaysMs: number[] }> {
  const maxAttempts = options.maxAttempts ?? 8;
  const baseDelayMs = options.baseDelayMs ?? 250;
  const maxDelayMs = options.maxDelayMs ?? 8000;
  const jitterRatio = options.jitterRatio ?? 0.2;
  const random = options.random ?? Math.random;
  const sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));

  const delaysMs: number[] = [];
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const result = await getTransaction(txHash);
      if (result.status === 'SUCCESS') {
        return { result, attempts: attempt, delaysMs };
      }
      if (result.status === 'FAILED') {
        throw new Error(`Soroban tx ${txHash} failed: ${result.errorResultXdr ?? 'unknown'}`);
      }
    } catch (err: any) {
      const code = err?.status ?? err?.statusCode;
      const retryable = code === 429 || code === 503 || err?.code === 'ETIMEDOUT';
      if (!retryable || attempt === maxAttempts) throw err;
    }
    if (attempt < maxAttempts) {
      const delay = computeBackoffWithJitter(attempt, baseDelayMs, maxDelayMs, jitterRatio, random);
      delaysMs.push(delay);
      await sleep(delay);
    }
  }
  throw new Error(`Timed out polling Soroban tx ${txHash} after ${maxAttempts} attempts`);
}
