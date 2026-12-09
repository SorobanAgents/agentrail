import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeBackoffWithJitter, pollSorobanTransaction } from '../src/infra/rpc-poller.ts';

describe('Soroban RPC transaction poller with jitter (#57)', () => {
  it('bounds exponential backoff with deterministic jitter', () => {
    const low = computeBackoffWithJitter(1, 200, 5000, 0.25, () => 0);
    const high = computeBackoffWithJitter(1, 200, 5000, 0.25, () => 1);
    const capped = computeBackoffWithJitter(10, 200, 1000, 0.0, () => 0.5);
    assert.equal(low, 150);
    assert.equal(high, 250);
    assert.equal(capped, 1000);
  });

  it('polls PENDING -> 429 -> SUCCESS and records jittered delays', async () => {
    let n = 0;
    const out = await pollSorobanTransaction(
      'tx_abc123',
      async (hash) => {
        n++;
        if (n === 1) return { status: 'NOT_FOUND', txHash: hash };
        if (n === 2) {
          const e: any = new Error('429');
          e.status = 429;
          throw e;
        }
        return { status: 'SUCCESS', txHash: hash, ledger: 6001234 };
      },
      { maxAttempts: 5, baseDelayMs: 100, jitterRatio: 0.1, random: () => 0.5, sleep: async () => {} },
    );
    assert.equal(out.result.status, 'SUCCESS');
    assert.equal(out.result.ledger, 6001234);
    assert.equal(out.attempts, 3);
    assert.deepEqual(out.delaysMs, [100, 200]);
  });

  it('aborts immediately when transaction fails on-chain', async () => {
    await assert.rejects(
      () =>
        pollSorobanTransaction(
          'tx_fail',
          async (hash) => ({ status: 'FAILED', txHash: hash, errorResultXdr: 'tx_bad_seq' }),
          { sleep: async () => {} },
        ),
      /tx_bad_seq/,
    );
  });
});
