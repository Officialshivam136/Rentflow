import { describe, expect, it, beforeEach } from "vitest";
import {
  calculateElectricityBill,
  formatINR,
  getPrimarySharePercent,
  splitAmountByShare,
  toPaise,
} from "@/lib/money";
import { canAccessLease, recalculateCycleTotals, resetMockStore } from "@/lib/mock-db";
import { createPaymentSchema, meterCalculateSchema } from "@/lib/validation";

describe("Money & Electricity Formula", () => {
  it("calculates units, rate, and fixed charge in integer paise", () => {
    const res = calculateElectricityBill({
      previous: 4275,
      current: 4455,
      ratePaise: toPaise(8),
      fixedChargePaise: toPaise(200),
    });

    expect(res.units).toBe(180);
    expect(res.billAmountPaise).toBe(164000); // ₹1,640.00
    expect(formatINR(res.billAmountPaise)).toContain("1,640");
  });

  it("throws when current reading is less than previous reading", () => {
    expect(() =>
      calculateElectricityBill({
        previous: 500,
        current: 450,
        ratePaise: 800,
      })
    ).toThrow();
  });

  it("validates integer paise and meter constraints via Zod", () => {
    const badMeter = meterCalculateSchema.safeParse({
      leaseId: "lease-1",
      previous: 200,
      current: 150,
      rate: 800,
    });
    expect(badMeter.success).toBe(false);

    const badPayment = createPaymentSchema.safeParse({
      cycleId: "cycle-2027-01",
      amount: 100.5, // fractional paise not allowed
      method: "upi",
    });
    expect(badPayment.success).toBe(false);
  });
});

describe("Permissions & Ledger Transitions", () => {
  beforeEach(() => {
    resetMockStore();
  });

  it("enforces lease access for landlord and assigned tenant, and blocks other users", () => {
    const store = resetMockStore();
    const landlord = store.profiles.find((p) => p.role === "landlord")!;
    const tenant = store.profiles.find((p) => p.role === "tenant")!;
    const outsider = {
      id: "prof-outsider",
      userId: "user-outsider",
      role: "tenant" as const,
      name: "Outsider",
      phone: "+91 90000 00000",
      createdAt: new Date().toISOString(),
    };

    expect(canAccessLease(store, landlord, "lease-1")).toBe(true);
    expect(canAccessLease(store, tenant, "lease-1")).toBe(true);
    expect(canAccessLease(store, outsider, "lease-1")).toBe(false);
  });

  it("keeps private documents hidden from the other party", () => {
    const store = resetMockStore();
    const landlord = store.profiles.find((p) => p.role === "landlord")!;
    const visibleToLandlord = store.documents.filter(
      (d) => d.visibility === "shared" || d.uploadedBy === landlord.id
    );
    expect(visibleToLandlord.some((d) => d.id === "doc-2")).toBe(false);
  });

  it("marks billing cycle paid once verified payments cover total", () => {
    const store = resetMockStore();
    const cycleJan = store.billingCycles.find((c) => c.id === "cycle-2027-01")!;
    expect(cycleJan.status).toBe("pending");

    store.payments.push({
      id: "pay-jan-test",
      cycleId: cycleJan.id,
      amount: cycleJan.total,
      method: "upi",
      paidAt: new Date().toISOString(),
      status: "verified",
      recordedBy: "prof-tenant-1",
      verifiedBy: "prof-landlord-1",
      createdAt: new Date().toISOString(),
    });

    const updated = recalculateCycleTotals(store, cycleJan.id);
    expect(updated?.status).toBe("paid");
  });

  it("splits room rent and electricity 50/50 when two roommates merge", () => {
    const totalRentPaise = toPaise(6000);
    const totalElecPaise = toPaise(1640);
    const coTenants = [{ sharePercent: 50 }];

    const primaryPct = getPrimarySharePercent(coTenants);
    expect(primaryPct).toBe(50);
    expect(splitAmountByShare(totalRentPaise, primaryPct)).toBe(toPaise(3000));
    expect(splitAmountByShare(totalRentPaise, 50)).toBe(toPaise(3000));
    expect(splitAmountByShare(totalElecPaise, 50)).toBe(toPaise(820));
  });
});
