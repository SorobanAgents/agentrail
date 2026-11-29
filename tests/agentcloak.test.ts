import { describe, it, expect, beforeEach } from "vitest";
import {
  AgentCloakPipeline,
  ViewingKeyManager,
} from "../src/lib/agentcloak-pipeline.js";

describe("Pillar 9: AgentCloak Privacy-Preserving Payroll Pipeline", () => {
  let pipeline: AgentCloakPipeline;
  const employerKey = "GBHM5SCH2R5W5S63HVMQCXOFGCEXPSE2KL4GYRJY7GRTL4MYDB6M2CKY";
  const aliceKey = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
  const bobKey = "GCKFBEIYV2U22IO2BJZXQEK6BD7AOGE5YVFOA6BN6PF4ZST5TWBACEL5";

  beforeEach(() => {
    pipeline = new AgentCloakPipeline(employerKey);
  });

  it("should generate role-scoped viewing keys with deterministic secrets", () => {
    const key1 = ViewingKeyManager.generateKey("EMPLOYEE", aliceKey, aliceKey);
    const key2 = ViewingKeyManager.generateKey("EMPLOYEE", aliceKey, aliceKey);

    expect(key1.role).toBe("EMPLOYEE");
    expect(key1.ownerPublicKey).toBe(aliceKey);
    expect(key1.derivedSecret).toBe(key2.derivedSecret); // Deterministic salt derivation
  });

  it("should shield a corporate payroll batch with on-chain ZK commitments", () => {
    const employees = [
      {
        employeePublicKey: aliceKey,
        designation: "Lead AI Engineer",
        grossSalaryUsdc: 6500,
        taxDeductionUsdc: 1300,
      },
      {
        employeePublicKey: bobKey,
        designation: "Soroban Smart Contract Auditor",
        grossSalaryUsdc: 8000,
        taxDeductionUsdc: 1600,
      },
    ];

    const manifest = pipeline.shieldPayroll(employees);

    expect(manifest.batchId).toBe(1);
    expect(manifest.employerPublicKey).toBe(employerKey);
    expect(manifest.totalEmployees).toBe(2);
    expect(manifest.totalGrossShieldedUsdc).toBe(14500);
    expect(manifest.totalTaxWithheldUsdc).toBe(2900);
    expect(manifest.totalNetSettledUsdc).toBe(11600);
    expect(manifest.entries.length).toBe(2);
    expect(manifest.settled).toBe(false);
    expect(manifest.merkleRootCommitment).toBeDefined();
    expect(manifest.complianceAttestationBatchHash).toBeDefined();

    // Verify individual entries have commitments and encrypted slips
    for (const entry of manifest.entries) {
      expect(entry.commitmentHash).toMatch(/^[a-f0-9]{64}$/);
      expect(entry.complianceAttestation).toMatch(/^[a-f0-9]{64}$/);
      expect(entry.encryptedSalarySlip).toContain(":");
      expect(entry.blindingFactorMask).toContain("SHIELDED");
    }
  });

  it("should allow an employee to decrypt their own salary slip using their Viewing Key", () => {
    const employees = [
      {
        employeePublicKey: aliceKey,
        designation: "Lead AI Engineer",
        grossSalaryUsdc: 6500,
        taxDeductionUsdc: 1300,
      },
    ];

    const manifest = pipeline.shieldPayroll(employees);
    const entry = manifest.entries[0];

    const aliceViewingKey = ViewingKeyManager.generateKey("EMPLOYEE", aliceKey, aliceKey);
    const decryptedSlip = pipeline.decryptSalarySlip(entry.encryptedSalarySlip, aliceViewingKey);

    expect(decryptedSlip.designation).toBe("Lead AI Engineer");
    expect(decryptedSlip.grossSalaryUsdc).toBe(6500);
    expect(decryptedSlip.taxDeductionUsdc).toBe(1300);
    expect(decryptedSlip.netPayoutUsdc).toBe(5200);
    expect(decryptedSlip.blindingFactor).toBeDefined();
  });

  it("should fail decryption when using another employee's viewing key", () => {
    const employees = [
      {
        employeePublicKey: aliceKey,
        designation: "Lead AI Engineer",
        grossSalaryUsdc: 6500,
        taxDeductionUsdc: 1300,
      },
    ];

    const manifest = pipeline.shieldPayroll(employees);
    const entry = manifest.entries[0];

    // Bob tries to decrypt Alice's slip
    const bobViewingKey = ViewingKeyManager.generateKey("EMPLOYEE", bobKey, bobKey);
    expect(() => {
      pipeline.decryptSalarySlip(entry.encryptedSalarySlip, bobViewingKey);
    }).toThrow();
  });

  it("should accurately verify regulatory audit attestations without exposing salary", () => {
    const employees = [
      {
        employeePublicKey: aliceKey,
        designation: "Lead AI Engineer",
        grossSalaryUsdc: 6500,
        taxDeductionUsdc: 1300,
      },
    ];

    const manifest = pipeline.shieldPayroll(employees);

    // Accurate figures match attestation
    const validAudit = pipeline.verifyAuditAttestation(
      manifest.batchId,
      aliceKey,
      6500,
      1300,
      5200
    );
    expect(validAudit.valid).toBe(true);
    expect(validAudit.complianceAttestationMatch).toBe(true);
    expect(validAudit.verifiedTaxWithholdingUsdc).toBe(1300);
    expect(validAudit.verifiedNetPayoutUsdc).toBe(5200);

    // Incorrect figures fail attestation
    const tamperedAudit = pipeline.verifyAuditAttestation(
      manifest.batchId,
      aliceKey,
      6500,
      500, // Tampered tax deduction
      6000
    );
    expect(tamperedAudit.valid).toBe(false);
    expect(tamperedAudit.complianceAttestationMatch).toBe(false);
    expect(tamperedAudit.verifiedTaxWithholdingUsdc).toBe(0);
  });

  it("should record batch settlement on Stellar Protocol 30 Mainnet", () => {
    const manifest = pipeline.shieldPayroll([
      {
        employeePublicKey: aliceKey,
        designation: "Lead AI Engineer",
        grossSalaryUsdc: 6500,
        taxDeductionUsdc: 1300,
      },
    ]);

    const txHash = "8dc7fe91ca99fd8b4955a5de28414ab8be153b316837a0d848bdb934d3f83c46";
    const ledger = 65731053;

    const settledManifest = pipeline.settleBatch(manifest.batchId, txHash, ledger);
    expect(settledManifest.settled).toBe(true);
    expect(settledManifest.stellarTxHash).toBe(txHash);
    expect(settledManifest.ledgerSequence).toBe(ledger);

    const stats = pipeline.getStats();
    expect(stats.totalBatchesShielded).toBe(1);
    expect(stats.totalEmployeesPaid).toBe(1);
    expect(stats.totalShieldedVolumeUsdc).toBe(6500);
    expect(stats.totalTaxWithheldUsdc).toBe(1300);
    expect(stats.lastSettledLedger).toBe(ledger);
  });
});
