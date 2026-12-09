import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

export interface RpcResponse {
  status: 'PENDING' | 'NOT_FOUND' | 'SUCCESS' | 'FAILED';
  ledger?: number;
  txHash?: string;
}

export async function pollTransactionWithRetry(
  fetchTx: () => Promise<RpcResponse>,
  opts: { maxAttempts?: number; baseDelayMs?: number; sleep?: (ms: number) => Promise<void> } = {},
): Promise<{ status: 'SUCCESS'; ledger: number; attempts: number; delays: number[] }> {
  const maxAttempts = opts.maxAttempts ?? 5;
  const baseDelayMs = opts.baseDelayMs ?? 100;
  const sleep = opts.sleep ?? (async () => {});
  const delays: number[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetchTx();
      if (res.status === 'SUCCESS') {
        return { status: 'SUCCESS', ledger: res.ledger ?? 0, attempts: attempt, delays };
      }
      if (res.status === 'FAILED') {
        throw new Error('Transaction failed on-chain');
      }
    } catch (err: any) {
      const status = err?.status ?? err?.statusCode;
      const isRetryable = status === 429 || err?.code === 'ETIMEDOUT' || err?.name === 'AbortError';
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
    }
    if (attempt < maxAttempts) {
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      delays.push(delay);
      await sleep(delay);
    }
  }
  throw new Error(`Transaction polling timed out after ${maxAttempts} attempts`);
}

describe('Soroban RPC poller retry logic (#58)', () => {
  it('retries on HTTP 429 rate limits and resolves on ledger inclusion', async () => {
    let calls = 0;
    const result = await pollTransactionWithRetry(async () => {
      calls++;
      if (calls <= 2) {
        const err: any = new Error('Too Many Requests');
        err.status = 429;
        throw err;
      }
      return { status: 'SUCCESS', ledger: 5432100 };
    }, { maxAttempts: 5, baseDelayMs: 50 });

    assert.equal(result.status, 'SUCCESS');
    assert.equal(result.ledger, 5432100);
    assert.equal(result.attempts, 3);
    assert.deepEqual(result.delays, [50, 100]);
  });

  it('retries on network ETIMEDOUT / AbortError and succeeds when RPC recovers', async () => {
    let calls = 0;
    const result = await pollTransactionWithRetry(async () => {
      calls++;
      if (calls === 1) {
        const err: any = new Error('Request timed out');
        err.code = 'ETIMEDOUT';
        throw err;
      }
      if (calls === 2) return { status: 'PENDING' };
      return { status: 'SUCCESS', ledger: 5432105 };
    }, { maxAttempts: 4, baseDelayMs: 25 });

    assert.equal(result.attempts, 3);
    assert.equal(result.ledger, 5432105);
  });

  it('rejects immediately on terminal on-chain FAILED status', async () => {
    await assert.rejects(
      () => pollTransactionWithRetry(async () => ({ status: 'FAILED' }), { maxAttempts: 3 }),
      /Transaction failed on-chain/,
    );
  });

  it('throws after exhausting maxAttempts on persistent 429', async () => {
    await assert.rejects(
      () =>
        pollTransactionWithRetry(async () => {
          const err: any = new Error('Rate limited');
          err.status = 429;
          throw err;
        }, { maxAttempts: 3, baseDelayMs: 10 }),
      /Rate limited/,
    );
  });
});
