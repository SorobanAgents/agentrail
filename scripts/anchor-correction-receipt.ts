#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (c) 2026 AgentRail Protocol Contributors

import { Keypair } from "@stellar/stellar-sdk";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AUDIT_TRAIL_MAINNET_URL, createAuditTrailProvider } from "../src/lib/audit-trail-provider.js";

async function main() {
  console.log("═══════════════════════════════════════════════════════════════════════════");
  console.log("🛠️ NIRIUM + AGENTRAIL: BUILD & ANCHOR CORRECTION RECEIPT");
  console.log("═══════════════════════════════════════════════════════════════════════════");

  const originalPath = path.resolve("receipts/mainnet-spend-1afd4afb.json");
  if (!fs.existsSync(originalPath)) {
    console.error("❌ Original receipt not found at:", originalPath);
    process.exit(1);
  }

  const originalRaw = fs.readFileSync(originalPath);
  const originalJson = JSON.parse(originalRaw.toString("utf8"));
  const originalSha256 = createHash("sha256").update(originalRaw).digest("hex");
  const originalCid = "QmdJowsxyyDjv8UxwgceawgpZN4zsDUDaKeSiqDpQX3p8a";

  console.log(`Original Receipt CID:     ${originalCid}`);
  console.log(`Original Content SHA-256: ${originalSha256}`);
  console.log(`Original Tx Hash:         ${originalJson.txHash}`);
  console.log(`Original Signer Account:  ${originalJson.agentPublicKey}`);

  // Load signer keypair
  const keyFilePath = path.resolve(".mainnet_agent_key.json");
  if (!fs.existsSync(keyFilePath)) {
    console.error("❌ Key file .mainnet_agent_key.json not found!");
    process.exit(1);
  }
  const keyData = JSON.parse(fs.readFileSync(keyFilePath, "utf8"));
  const agentKeypair = Keypair.fromSecret(keyData.secretKey);
  console.log(`Loaded Keypair:           ${agentKeypair.publicKey()}`);

  if (agentKeypair.publicKey() !== originalJson.agentPublicKey) {
    console.error("❌ Keypair mismatch with original receipt signer!");
    process.exit(1);
  }

  // Construct official Nirium Correction Document
  const correctionDoc = {
    schema: "agentrail.correction.v1",
    corrects: {
      cid: originalCid,
      sha256: originalSha256,
      txHash: originalJson.txHash,
    },
    reason: "Direct 0.001 XLM payment (tx 1afd4afb9df3857466f70c09b8b5cabc514ac69c9aa1df316cf2168c5c72dcbb) on 24 Nov 2026 was an account-to-account spend that did not touch DeFindex treasury vault CAMDXG6L4LXLXXV675KZSHM3BMSETZ4NVMC7JYIQCZ2JTG54OMSK57MH. Dropping contractId from receipt attributes.",
    correction: {
      field: "contractId",
      previousValue: "CAMDXG6L4LXLXXV675KZSHM3BMSETZ4NVMC7JYIQCZ2JTG54OMSK57MH",
      correctedValue: null,
    },
    correctedReceipt: {
      kind: originalJson.kind,
      version: originalJson.version,
      allowanceId: originalJson.allowanceId,
      agentPublicKey: originalJson.agentPublicKey,
      destination: originalJson.destination,
      amountStroops: originalJson.amountStroops,
      feeStroops: originalJson.feeStroops,
      netStroops: originalJson.netStroops,
      timestamp: originalJson.timestamp,
      txHash: originalJson.txHash,
    },
    issuer: agentKeypair.publicKey(),
    correctedAt: Math.floor(Date.now() / 1000),
  };

  const canonicalCorrection = JSON.stringify(correctionDoc, null, 2) + "\n";
  const correctionSha256 = createHash("sha256").update(Buffer.from(canonicalCorrection, "utf8")).digest("hex");

  console.log(`\nCorrection Content SHA-256: ${correctionSha256}`);

  // Sign with the exact same key
  const statement = Buffer.from(`nirium-audit-v1:${correctionSha256}`, "utf8");
  const signature = agentKeypair.sign(statement).toString("base64");

  console.log("\nAnchoring Correction to Nirium Mainnet Audit Node...");
  const provider = createAuditTrailProvider({
    baseUrl: AUDIT_TRAIL_MAINNET_URL,
    timeoutMs: 15000,
  });

  try {
    const anchorResult = await provider.anchor({
      hash: correctionSha256,
      tag: "agentrail-receipt-correction",
      txHash: originalJson.txHash,
      network: "pubnet",
      agent: {
        id: "agentrail",
        key: agentKeypair.publicKey(),
        signature,
      },
    });

    console.log("✅ CORRECTION RECEIPT ANCHORED SUCCESSFULLY!");
    console.log(`   [New Correction CID]   ${anchorResult.cid}`);
    console.log(`   [Content SHA-256]      ${anchorResult.contentSha256}`);
    console.log(`   [Attested By]          ${anchorResult.attestedBy ?? agentKeypair.publicKey()}`);
    console.log(`   [Nirium Verify URL]    https://nirium.xyz/verify?cid=${anchorResult.cid}`);

    // Save correction document and anchor outcome
    const correctionFilePath = path.resolve("receipts/correction-mainnet-spend-1afd4afb.json");
    fs.writeFileSync(correctionFilePath, canonicalCorrection, "utf8");
    console.log(`   [Saved Record]         ${correctionFilePath}`);

    const metadataPath = path.resolve("receipts/correction-mainnet-spend-1afd4afb.receipt.json");
    fs.writeFileSync(
      metadataPath,
      JSON.stringify(
        {
          cid: anchorResult.cid,
          contentSha256: anchorResult.contentSha256,
          originalCid,
          originalSha256,
          txHash: originalJson.txHash,
          attestedBy: agentKeypair.publicKey(),
          anchoredAt: anchorResult.anchoredAt ?? new Date().toISOString(),
          verifyUrl: `https://nirium.xyz/verify?cid=${anchorResult.cid}`,
        },
        null,
        2
      ) + "\n",
      "utf8"
    );
    console.log(`   [Saved Metadata]       ${metadataPath}`);

    return {
      cid: anchorResult.cid,
      contentSha256: anchorResult.contentSha256,
    };
  } catch (err) {
    console.error("❌ Failed to anchor correction receipt:", err);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
