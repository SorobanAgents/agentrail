export interface RfqQuoteInput {
  sellAsset: string;
  buyAsset: string;
  sellAmount?: number;
  buyAmount?: number;
  price: number; // sellAsset per 1 buyAsset
  feePercent?: number;
  maxSlippageBps?: number;
}

export interface RfqQuoteResult {
  sellAsset: string;
  buyAsset: string;
  sellAmount: number;
  buyAmount: number;
  feeAmount: number;
  effectivePrice: number;
  worstCaseBuyAmount: number;
}

export function calculateSep38RfqQuote(input: RfqQuoteInput): RfqQuoteResult {
  const { sellAsset, buyAsset, price } = input;
  const feePct = input.feePercent ?? 0;
  const maxSlippageBps = input.maxSlippageBps ?? 50;

  if (!Number.isFinite(price) || price <= 0) throw new RangeError('price must be positive');
  if (feePct < 0 || feePct >= 100) throw new RangeError('feePercent must be in [0, 100)');
  if (maxSlippageBps < 0 || maxSlippageBps > 5000) throw new RangeError('maxSlippageBps out of bounds');

  let sellAmount: number;
  let buyAmount: number;
  let feeAmount: number;

  if (input.sellAmount !== undefined) {
    if (input.sellAmount <= 0) throw new RangeError('sellAmount must be positive');
    sellAmount = input.sellAmount;
    feeAmount = Number(((sellAmount * feePct) / 100).toFixed(7));
    buyAmount = Number(((sellAmount - feeAmount) / price).toFixed(7));
  } else if (input.buyAmount !== undefined) {
    if (input.buyAmount <= 0) throw new RangeError('buyAmount must be positive');
    buyAmount = input.buyAmount;
    const netSell = buyAmount * price;
    sellAmount = Number((netSell / (1 - feePct / 100)).toFixed(7));
    feeAmount = Number((sellAmount - netSell).toFixed(7));
  } else {
    throw new Error('Either sellAmount or buyAmount must be provided');
  }

  const effectivePrice = Number((sellAmount / buyAmount).toFixed(7));
  const worstCaseBuyAmount = Number((buyAmount * (1 - maxSlippageBps / 10000)).toFixed(7));

  return { sellAsset, buyAsset, sellAmount, buyAmount, feeAmount, effectivePrice, worstCaseBuyAmount };
}
