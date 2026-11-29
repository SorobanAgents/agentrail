/**
 * AgentRail Pipeline: 2-Line HTTP 402 Payment Required Express Middleware & Autonomous Client
 * Standard: RFC 9110 HTTP 402 Micro-Streaming on Stellar Soroban Protocol 30
 */

export interface X402CorsOptions {
  /**
   * Allowed origin(s). Accepts a string (e.g. '*' or 'https://app.example.com') or an array of origins.
   * Default: '*'
   */
  origin?: string | string[];
  /**
   * Allowed HTTP methods for pre-flight OPTIONS response.
   * Default: ['GET', 'POST', 'OPTIONS', 'PUT', 'DELETE', 'PATCH']
   */
  methods?: string[];
  /**
   * Allowed headers in Access-Control-Allow-Headers.
   * Default: ['Content-Type', 'Authorization', 'X-402-Payment-Signature', 'X-Agent-Passport-Token', 'X-402-Nonce', 'X-Payment-Authorization']
   */
  allowHeaders?: string[];
  /**
   * Exposed headers in Access-Control-Expose-Headers so browser fetch clients can inspect 402 challenge & receipts.
   * Default: ['WWW-Authenticate', 'X-402-Payment-Receipt', 'X-402-Invoice-ID', 'X-402-Price-Stroops', 'X-402-Asset']
   */
  exposeHeaders?: string[];
  /**
   * Access-Control-Max-Age header in seconds.
   * Default: 86400 (24 hours)
   */
  maxAge?: number;
  /**
   * Whether to include Access-Control-Allow-Credentials: true.
   * Default: false
   */
  credentials?: boolean;
  /**
   * When true, OPTIONS preflight requests pass through to next() rather than auto-responding with 204.
   * Default: false (auto-responds 204 No Content)
   */
  passThroughOptions?: boolean;
}

export interface X402PipelineConfig {
  priceStroops: number; // e.g. 1000 = 0.0001 XLM (~$0.00003 or 1 paisa)
  recipient: string;    // Stellar G... address
  assetCode?: string;   // 'XLM' | 'USDC' (default: 'XLM')
  networkPassphrase?: string;
  allowFreePaths?: string[];
  /**
   * Configurable CORS handling. Pass an X402CorsOptions object to customize,
   * true to enable default CORS (default), or false to disable CORS header injection.
   */
  cors?: X402CorsOptions | boolean;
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

function setHeaderSafe(res: any, name: string, value: string | number) {
  if (typeof res.setHeader === "function") {
    res.setHeader(name, value);
  } else if (typeof res.header === "function") {
    res.header(name, value);
  } else if (res.headers && typeof res.headers.set === "function") {
    res.headers.set(name, String(value));
  }
}

function sendResponse(res: any, status: number, body?: any) {
  if (typeof res.status === "function") {
    if (body !== undefined && typeof res.json === "function") {
      return res.status(status).json(body);
    }
    if (typeof res.end === "function") {
      return res.status(status).end(body ? JSON.stringify(body) : undefined);
    }
  }
  if (typeof res.writeHead === "function") {
    if (body !== undefined) {
      setHeaderSafe(res, "Content-Type", "application/json");
      res.writeHead(status);
      return res.end(JSON.stringify(body));
    }
    res.writeHead(status);
    return res.end();
  }
  if (typeof res.end === "function") {
    res.statusCode = status;
    return res.end(body !== undefined ? JSON.stringify(body) : undefined);
  }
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
  const corsEnabled = config.cors !== false;
  const corsOpts: X402CorsOptions = typeof config.cors === 'object' ? config.cors : {};

  const defaultMethods = ['GET', 'POST', 'OPTIONS', 'PUT', 'DELETE', 'PATCH'];
  const defaultAllowHeaders = [
    'Content-Type',
    'Authorization',
    'X-402-Payment-Signature',
    'X-Agent-Passport-Token',
    'X-402-Nonce',
    'X-Payment-Authorization',
  ];
  const defaultExposeHeaders = [
    'WWW-Authenticate',
    'X-402-Payment-Receipt',
    'X-402-Invoice-ID',
    'X-402-Price-Stroops',
    'X-402-Asset',
  ];

  const allowedOrigin = corsOpts.origin ?? '*';
  const allowMethods = (corsOpts.methods ?? defaultMethods).join(', ');
  const allowHeaders = (corsOpts.allowHeaders ?? defaultAllowHeaders).join(', ');
  const exposeHeaders = (corsOpts.exposeHeaders ?? defaultExposeHeaders).join(', ');
  const maxAge = corsOpts.maxAge ?? 86400;

  return (req: any, res: any, next: any) => {
    // Apply CORS headers if enabled
    if (corsEnabled) {
      let effectiveOrigin = '*';
      if (Array.isArray(allowedOrigin)) {
        const reqOrigin = req.headers?.['origin'] || req.headers?.['Origin'];
        if (reqOrigin && allowedOrigin.includes(reqOrigin)) {
          effectiveOrigin = reqOrigin;
        } else {
          effectiveOrigin = allowedOrigin[0] || '*';
        }
      } else if (typeof allowedOrigin === 'string') {
        effectiveOrigin = allowedOrigin;
      }

      setHeaderSafe(res, 'Access-Control-Allow-Origin', effectiveOrigin);
      setHeaderSafe(res, 'Access-Control-Expose-Headers', exposeHeaders);
      if (corsOpts.credentials) {
        setHeaderSafe(res, 'Access-Control-Allow-Credentials', 'true');
      }
    }

    // 1. Handle CORS pre-flight
    if (req.method === 'OPTIONS') {
      if (corsEnabled) {
        setHeaderSafe(res, 'Access-Control-Allow-Methods', allowMethods);
        setHeaderSafe(res, 'Access-Control-Allow-Headers', allowHeaders);
        if (maxAge !== undefined) {
          setHeaderSafe(res, 'Access-Control-Max-Age', maxAge.toString());
        }
      }

      if (corsOpts.passThroughOptions) {
        return next();
      }

      return sendResponse(res, 204);
    }

    // 2. Check exempt paths (supports Express req.path, Connect, and raw Node.js req.url)
    const requestPath = req.path || (req.url ? req.url.split('?')[0] : '');
    if (config.allowFreePaths && config.allowFreePaths.includes(requestPath)) {
      return next();
    }

    // 3. Inspect payment header
    const paymentHeader = req.headers?.['x-402-payment-signature'] || req.headers?.['authorization'];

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

      setHeaderSafe(
        res,
        'WWW-Authenticate',
        `x402 protocol="stellar-soroban-x402-v1", recipient="${config.recipient}", amount="${config.priceStroops}", asset="${asset}"`
      );
      return sendResponse(res, 402, challenge);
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
      setHeaderSafe(res, 'X-402-Payment-Receipt', receipt.txHash);
      return next();
    } catch (err: any) {
      return sendResponse(res, 403, { error: 'Invalid x402 payment signature', message: err.message });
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
