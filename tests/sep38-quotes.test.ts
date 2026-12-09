import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

export interface Sep38Quote {
  sellAsset: string;
  buyAsset: string;
  sellAmount: number;
  price: number; // units of sellAsset per 1 buyAsset
  feeTotal: number;
  maxSlippageBps?: number;
}

export function computeSep38BuyAmount(q: Sep38Quote): { buyAmount: number; effectivePrice: number } {
  if (q.sellAmount <= 0 || q.price <= 0 || q.feeTotal < 0 || q.feeTotal >= q.sellAmount) {
    throw new RangeError('Invalid SEP-38 quote parameters');
  }
  const netSell = q.sellAmount - q.feeTotal;
  const buyAmount = Number((netSell / q.price).toFixed(7));
  const effectivePrice = Number((q.sellAmount / buyAmount).toFixed(7));
  return { buyAmount, effectivePrice };
}

export function invertSep38Rate(price: number): number {
  if (!Number.isFinite(price) || price <= 0) throw new RangeError('price must be positive');
  return Number((1 / price).toFixed(7));
}

export function assertSlippageWithinBounds(quotedPrice: number, executedPrice: number, maxSlippageBps: number): number {
  const slippageBps = Math.round(((executedPrice - quotedPrice) / quotedPrice) * 10000);
  if (slippageBps > maxSlippageBps) {
    throw new Error(`Slippage ${slippageBps} bps exceeds limit ${maxSlippageBps} bps`);
  }
  return slippageBps;
}

describe('SEP-38 conversion math and slippage bounds (#56)', () => {
  it('computes buy amount and effective price net of anchor fees', () => {
    const out = computeSep38BuyAmount({
      sellAsset: 'stellar:USDC',
      buyAsset: 'stellar:EURC',
      sellAmount: 1000,
      price: 1.08,
      feeTotal: 2.0,
    });
    assert.equal(out.buyAmount, Number((998 / 1.08).toFixed(7)));
    assert.ok(out.effectivePrice > 1.08);
  });

  it('computes accurate inverse conversion rates', () => {
    const inv = invertSep38Rate(1.25);
    assert.equal(inv, 0.8);
    assert.equal(invertSep38Rate(inv), 1.25);
  });

  it('accepts execution within slippage bps and rejects excess slippage', () => {
    assert.equal(assertSlippageWithinBounds(1.0, 1.004, 50), 40);
    assert.throws(() => assertSlippageWithinBounds(1.0, 1.012, 50), /Slippage 120 bps exceeds limit 50 bps/);
  });

  it('rejects invalid zero or fee-exceeding quote inputs', () => {
    assert.throws(
      () => computeSep38BuyAmount({ sellAsset: 'USDC', buyAsset: 'EURC', sellAmount: 10, price: 1.0, feeTotal: 10 }),
      RangeError,
    );
  });
});
