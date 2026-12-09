import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateSep38RfqQuote } from '../src/sep/sep38-rfq.ts';

describe('SEP-38 Anchor RFQ price quote calculator (#55)', () => {
  it('calculates sell-side RFQ quote with fee and slippage floor', () => {
    const q = calculateSep38RfqQuote({
      sellAsset: 'stellar:USDC',
      buyAsset: 'stellar:EURC',
      sellAmount: 1000,
      price: 1.08,
      feePercent: 0.5,
      maxSlippageBps: 50,
    });
    assert.equal(q.feeAmount, 5);
    assert.equal(q.buyAmount, Number((995 / 1.08).toFixed(7)));
    assert.ok(q.worstCaseBuyAmount < q.buyAmount);
  });

  it('calculates buy-side RFQ quote (exact buyAmount)', () => {
    const q = calculateSep38RfqQuote({
      sellAsset: 'stellar:USDC',
      buyAsset: 'stellar:EURC',
      buyAmount: 100,
      price: 1.1,
      feePercent: 1.0,
    });
    assert.equal(q.buyAmount, 100);
    assert.ok(q.sellAmount > 110);
    assert.ok(q.feeAmount > 0);
  });

  it('rejects invalid price or missing amount', () => {
    assert.throws(() => calculateSep38RfqQuote({ sellAsset: 'USDC', buyAsset: 'EURC', sellAmount: 10, price: 0 }), RangeError);
    assert.throws(() => calculateSep38RfqQuote({ sellAsset: 'USDC', buyAsset: 'EURC', price: 1.0 }), /Either sellAmount or buyAmount/);
  });
});
