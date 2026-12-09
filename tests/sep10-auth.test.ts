import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

export interface Sep10Challenge {
  nonce: string;
  homeDomain: string;
  clientAccount: string;
  issuedAt: number;
  expiresAt: number;
}

export function signChallenge(challenge: Sep10Challenge, privateKey: crypto.KeyObject): string {
  const payload = Buffer.from(JSON.stringify(challenge), 'utf8');
  return crypto.sign(null, payload, privateKey).toString('base64');
}

export function verifySep10Challenge(
  challenge: Sep10Challenge,
  signatureB64: string,
  publicKey: crypto.KeyObject,
  nowSec: number,
  expectedDomain: string,
): { valid: boolean; reason?: string } {
  if (challenge.homeDomain !== expectedDomain) return { valid: false, reason: 'domain_mismatch' };
  if (nowSec < challenge.issuedAt || nowSec > challenge.expiresAt) return { valid: false, reason: 'expired_challenge' };
  const payload = Buffer.from(JSON.stringify(challenge), 'utf8');
  const sig = Buffer.from(signatureB64, 'base64');
  const ok = crypto.verify(null, payload, publicKey, sig);
  return ok ? { valid: true } : { valid: false, reason: 'invalid_signature' };
}

describe('SEP-10 challenge transaction signature verification (#54)', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const { publicKey: otherPub } = crypto.generateKeyPairSync('ed25519');
  const now = 1796840000;
  const challenge: Sep10Challenge = {
    nonce: crypto.randomBytes(16).toString('hex'),
    homeDomain: 'agentrail.soroban.io',
    clientAccount: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
    issuedAt: now - 30,
    expiresAt: now + 300,
  };

  it('verifies a valid Ed25519 SEP-10 challenge signature within timebounds', () => {
    const sig = signChallenge(challenge, privateKey);
    const res = verifySep10Challenge(challenge, sig, publicKey, now, 'agentrail.soroban.io');
    assert.deepEqual(res, { valid: true });
  });

  it('rejects signature verified against the wrong public key', () => {
    const sig = signChallenge(challenge, privateKey);
    const res = verifySep10Challenge(challenge, sig, otherPub, now, 'agentrail.soroban.io');
    assert.deepEqual(res, { valid: false, reason: 'invalid_signature' });
  });

  it('rejects expired challenge and mismatched home_domain', () => {
    const sig = signChallenge(challenge, privateKey);
    assert.deepEqual(verifySep10Challenge(challenge, sig, publicKey, now + 600, 'agentrail.soroban.io'), {
      valid: false,
      reason: 'expired_challenge',
    });
    assert.deepEqual(verifySep10Challenge(challenge, sig, publicKey, now, 'evil.example.com'), {
      valid: false,
      reason: 'domain_mismatch',
    });
  });
});
