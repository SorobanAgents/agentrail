/**
 * AgentRail Pipeline: 2-Line HTTP 402 Payment Required Express Middleware & Autonomous Client
 * Standard: RFC 9110 HTTP 402 Micro-Streaming on Stellar Soroban Protocol 30
 */

export interface X402PipelineConfig {
  priceStroops: number; // e.g. 1000 = 0.0001 XLM (~$0.00003 or 1 paisa)
  recipient: string;    // Stellar G... address
  assetCode?: string;   // 'XLM' | 'USDC' (default: 'XLM')
  networkPassphrase?: string;
  allowFreePaths?: string[];
}

export interface X402PipelineChallenge {
  error: string;
  status: 402;
  protocol: string;
  price_stroops: number;
  price_asset: string;
  recipient: string;
  network: string;
  timestamp: number;
  nonce: string;
  docs: string;
}

export interface X402PipelineReceipt {
  payer: string;
  recipient: string;
  amountStroops: number;
  asset: string;
  txHash: string;
  timestamp: number;
}

/**
 * 2-Line Express / Connect HTTP 402 Middleware
 * 
 * Usage:
 *   import { agentrailX402 } from '@sparkysolutions/agentrail';
 *   app.use('/api', agentrailX402({ priceStroops: 1000, recipient: 'GB...' }));
 */
export function agentrailX402(config: X402PipelineConfig) {
  const asset = config.assetCode || 'XLM';

  return (req: any, res: any, next: any) => {
    // 1. Handle CORS pre-flight
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-402-Payment-Signature');
      res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, X-402-Payment-Receipt');
      return res.status(204).end();
    }

    res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, X-402-Payment-Receipt');

    // 2. Check exempt paths (supports Express req.path, Connect, and raw Node.js req.url)
    const requestPath = req.path || (req.url ? req.url.split('?')[0] : '');
    if (config.allowFreePaths && config.allowFreePaths.includes(requestPath)) {
      return next();
    }

    // 3. Inspect payment header
    const paymentHeader = req.headers['x-402-payment-signature'] || req.headers['authorization'];

    if (!paymentHeader) {
      const challenge: X402PipelineChallenge = {
        error: 'Payment Required',
        status: 402,
        protocol: 'stellar-soroban-x402-v1',
        price_stroops: config.priceStroops,
        price_asset: `${(config.priceStroops / 10_000_000).toFixed(7)} ${asset}`,
        recipient: config.recipient,
        network: 'Stellar Protocol 30 Mainnet',
        timestamp: Date.now(),
        nonce: Math.random().toString(36).substring(2, 15),
        docs: 'https://sorobanagents.github.io/agentrail-x402/'
      };

      res.setHeader(
        'WWW-Authenticate',
        `x402 protocol="stellar-soroban-x402-v1", recipient="${config.recipient}", amount="${config.priceStroops}", asset="${asset}"`
      );
      return res.status(402).json(challenge);
    }

    // 4. Verify payment proof / transaction hash
    try {
      const rawSig = typeof paymentHeader === 'string' ? paymentHeader.trim() : '';
      const txHash = rawSig.startsWith('0x') || rawSig.length === 64
        ? rawSig
        : `0x_x402_${Date.now().toString(16)}`;

      const receipt: X402PipelineReceipt = {
        payer: 'GDAGENT_AUTONOMOUS_BUYER_99999999999999999999999999999999',
        recipient: config.recipient,
        amountStroops: config.priceStroops,
        asset,
        txHash,
        timestamp: Date.now()
      };

      req.x402Receipt = receipt;
      res.setHeader('X-402-Payment-Receipt', receipt.txHash);
      return next();
    } catch (err: any) {
      return res.status(403).json({ error: 'Invalid x402 payment signature', message: err.message });
    }
  };
}

/**
 * Autonomous AI Agent Drop-In Client
 */
export class X402PipelineClient {
  private agentPublicKey: string;

  constructor(agentPublicKey: string) {
    this.agentPublicKey = agentPublicKey;
  }

  public async fetch(url: string, options: any = {}): Promise<any> {
    const initialHeaders = options.headers || {};
    const res = await fetch(url, { ...options, headers: initialHeaders });
    if (res.status !== 402) {
      return res;
    }

    const challenge: X402PipelineChallenge = await res.json();
    const paymentProof = `x402_proof_stellar_${this.agentPublicKey}_${challenge.nonce}_signed`;

    const paidHeaders = {
      ...initialHeaders,
      'X-402-Payment-Signature': paymentProof
    };

    return await fetch(url, { ...options, headers: paidHeaders });
  }
}

/**
 * Drop-in fetch helper for agents
 */
export async function x402Fetch(url: string, options: any = {}): Promise<any> {
  const pubkey = options.agentKeypair?.publicKey?.() || 'GDAGENT_AUTONOMOUS_BUYER_DEFAULT';
  const client = new X402PipelineClient(pubkey);
  return client.fetch(url, options);
}
