import { describe, it, expect } from "vitest";
import { AgentDePinPipeline } from "../src/lib/agentdepin-pipeline.js";

describe("AgentDePinPipeline - IoT Hardware Micro-Streaming Protocol", () => {
  const recipient = "GBHRSZLBJNR32ERCZT6PE3HJVVQGXT5KWQXGL5SVEPJXUQUDXSDBCWVE";

  it("registers hardware devices with custom rates", () => {
    const pipeline = new AgentDePinPipeline();
    const dev = pipeline.registerDevice("ev_charger", recipient, 500, "watt_hour");

    expect(dev.deviceId).toBe(1);
    expect(dev.deviceType).toBe("ev_charger");
    expect(dev.rateStroopsPerUnit).toBe(500);
    expect(dev.accumulatedStroops).toBe(0);
  });

  it("records telemetry ticks and computes cryptographic digests", () => {
    const pipeline = new AgentDePinPipeline();
    const dev = pipeline.registerDevice("solar_inverter", recipient, 200, "watt_hour");

    const tick = pipeline.recordTick(dev.deviceId, 50, { solarW: 1200 });
    expect(tick.success).toBe(true);
    expect(tick.unitsMetered).toBe(50);
    expect(tick.accumulatedStroops).toBe(10000); // 50 * 200
    expect(tick.telemetryDigest.length).toBe(64);

    const status = pipeline.getDeviceStatus(dev.deviceId);
    expect(status?.accumulatedStroops).toBe(10000);
  });

  it("settles stream balance and resets accumulated meter", () => {
    const pipeline = new AgentDePinPipeline();
    const dev = pipeline.registerDevice("smart_meter", recipient, 100, "kwh");
    pipeline.recordTick(dev.deviceId, 10);

    const settlement = pipeline.settleStream(dev.deviceId);
    expect(settlement.success).toBe(true);
    expect(settlement.settledStroops).toBe(1000);
    expect(settlement.recipient).toBe(recipient);
    expect(settlement.status).toBe("SETTLED_ON_PROTOCOL_30");

    const postStatus = pipeline.getDeviceStatus(dev.deviceId);
    expect(postStatus?.accumulatedStroops).toBe(0);
    expect(postStatus?.totalSettledStroops).toBe(1000);
  });
});
