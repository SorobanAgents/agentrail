import { describe, it, expect, vi } from "vitest";
import { agentrailX402, X402PipelineConfig, resetX402ReplayCache } from "../src/lib/x402-pipeline.js";

function createMockHttp() {
  const headers: Record<string, string> = {};
  const req: any = {
    method: "GET",
    path: "/api/protected-resource",
    headers: {},
  };

  const res: any = {
    statusCode: 200,
    headers,
    setHeader: vi.fn((name: string, value: string) => {
      headers[name.toLowerCase()] = String(value);
    }),
    status: vi.fn(function (code: number) {
      this.statusCode = code;
      return this;
    }),
    json: vi.fn(function (data: any) {
      this.body = data;
      return this;
    }),
    end: vi.fn(function (data?: any) {
      if (data) this.body = data;
      return this;
    }),
  };

  const next = vi.fn();
  return { req, res, next, headers };
}

describe("agentrailX402 - Configurable CORS & Pre-Flight OPTIONS Middleware (#104)", () => {
  const recipient = "GBHRSZLBJNR32ERCZT6PE3HJVVQGXT5KWQXGL5SVEPJXUQUDXSDBCWVE";
  const defaultConfig: X402PipelineConfig = {
    priceStroops: 1000,
    recipient,
  };

  it("should respond with 204 No Content for pre-flight OPTIONS request by default", () => {
    const middleware = agentrailX402(defaultConfig);
    const { req, res, next, headers } = createMockHttp();
    req.method = "OPTIONS";

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(204);
    expect(headers["access-control-allow-origin"]).toBe("*");
    expect(headers["access-control-allow-methods"]).toContain("OPTIONS");
    expect(headers["access-control-allow-methods"]).toContain("GET");
    expect(headers["access-control-allow-methods"]).toContain("POST");
    expect(headers["access-control-allow-headers"]).toContain("X-402-Payment-Signature");
    expect(headers["access-control-expose-headers"]).toContain("WWW-Authenticate");
    expect(headers["access-control-expose-headers"]).toContain("X-402-Payment-Receipt");
    expect(headers["access-control-max-age"]).toBe("86400");
  });

  it("should support passThroughOptions: true to pass OPTIONS through to next handler", () => {
    const middleware = agentrailX402({
      ...defaultConfig,
      cors: { passThroughOptions: true },
    });
    const { req, res, next, headers } = createMockHttp();
    req.method = "OPTIONS";

    middleware(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(headers["access-control-allow-origin"]).toBe("*");
  });

  it("should expose WWW-Authenticate and X-402-Payment-Receipt on 402 Challenge response", () => {
    const middleware = agentrailX402(defaultConfig);
    const { req, res, next, headers } = createMockHttp();
    req.method = "GET";

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(402);
    expect(headers["access-control-expose-headers"]).toBe(
      "WWW-Authenticate, X-402-Payment-Receipt, X-402-Invoice-ID, X-402-Price-Stroops, X-402-Asset"
    );
    expect(headers["www-authenticate"]).toContain('x402 protocol="stellar-soroban-x402-v1"');
    expect(headers["www-authenticate"]).toContain(recipient);
    expect(res.body).toBeDefined();
    expect(res.body.status).toBe(402);
  });

  it("should support custom origin, custom exposed headers, and credentials", () => {
    const middleware = agentrailX402({
      ...defaultConfig,
      cors: {
        origin: "https://agentrail.dapp.io",
        exposeHeaders: ["WWW-Authenticate", "X-402-Payment-Receipt", "X-Custom-Telemetry"],
        allowHeaders: ["Content-Type", "Authorization", "X-Custom-Client"],
        methods: ["GET", "POST", "OPTIONS"],
        maxAge: 3600,
        credentials: true,
      },
    });

    const { req, res, next, headers } = createMockHttp();
    req.method = "OPTIONS";
    req.headers["origin"] = "https://agentrail.dapp.io";

    middleware(req, res, next);

    expect(res.statusCode).toBe(204);
    expect(headers["access-control-allow-origin"]).toBe("https://agentrail.dapp.io");
    expect(headers["access-control-expose-headers"]).toBe(
      "WWW-Authenticate, X-402-Payment-Receipt, X-Custom-Telemetry"
    );
    expect(headers["access-control-allow-headers"]).toBe(
      "Content-Type, Authorization, X-Custom-Client"
    );
    expect(headers["access-control-allow-methods"]).toBe("GET, POST, OPTIONS");
    expect(headers["access-control-max-age"]).toBe("3600");
    expect(headers["access-control-allow-credentials"]).toBe("true");
  });

  it("should support an array of allowed origins matching the request origin", () => {
    const allowed = ["https://sub1.dapp.org", "https://sub2.dapp.org"];
    const middleware = agentrailX402({
      ...defaultConfig,
      cors: { origin: allowed },
    });

    // Request from sub2
    const { req, res, next, headers } = createMockHttp();
    req.headers["origin"] = "https://sub2.dapp.org";

    middleware(req, res, next);

    expect(headers["access-control-allow-origin"]).toBe("https://sub2.dapp.org");
  });

  it("should fall back to first origin if request origin is not in allowed array", () => {
    const allowed = ["https://sub1.dapp.org", "https://sub2.dapp.org"];
    const middleware = agentrailX402({
      ...defaultConfig,
      cors: { origin: allowed },
    });

    const { req, res, next, headers } = createMockHttp();
    req.headers["origin"] = "https://unauthorized.evil.com";

    middleware(req, res, next);

    expect(headers["access-control-allow-origin"]).toBe("https://sub1.dapp.org");
  });

  it("should omit CORS headers when cors is explicitly set to false", () => {
    const middleware = agentrailX402({
      ...defaultConfig,
      cors: false,
    });

    const { req, res, next, headers } = createMockHttp();
    req.method = "GET";

    middleware(req, res, next);

    expect(headers["access-control-allow-origin"]).toBeUndefined();
    expect(headers["access-control-expose-headers"]).toBeUndefined();
    expect(res.statusCode).toBe(402);
  });

  it("should expose X-402-Payment-Receipt header on valid payment authorization", () => {
    const middleware = agentrailX402(defaultConfig);
    const { req, res, next, headers } = createMockHttp();
    req.headers["x-402-payment-signature"] = "0x" + "f".repeat(64);

    middleware(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(headers["x-402-payment-receipt"]).toBe("0x" + "f".repeat(64));
    expect(headers["access-control-expose-headers"]).toContain("X-402-Payment-Receipt");
    expect(req.x402Receipt).toBeDefined();
    expect(req.x402Receipt.amountStroops).toBe(1000);
  });

  it("should prevent double-spending when replay protection is enabled", async () => {
    resetX402ReplayCache();
    const middleware = agentrailX402({
      ...defaultConfig,
      enableReplayProtection: true,
    });

    const txHash = "e".repeat(64);
    const first = createMockHttp();
    first.req.headers["x-402-payment-signature"] = txHash;
    await middleware(first.req, first.res, first.next);
    expect(first.next).toHaveBeenCalledOnce();

    // Second call with same hash must be rejected with 403
    const replay = createMockHttp();
    replay.req.headers["x-402-payment-signature"] = txHash;
    await middleware(replay.req, replay.res, replay.next);
    expect(replay.next).not.toHaveBeenCalled();
    expect(replay.res.statusCode).toBe(403);
    expect(replay.res.body?.error).toContain("Double spending detected");
  });

  it("should reject non-hex or malformed transaction hashes when verifyOnChain is requested", async () => {
    const middleware = agentrailX402({
      ...defaultConfig,
      verifyOnChain: true,
    });

    const { req, res, next } = createMockHttp();
    req.headers["x-402-payment-signature"] = "invalid_hash_string";
    await middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
    expect(res.body?.error).toContain("Invalid on-chain transaction hash");
  });
});
