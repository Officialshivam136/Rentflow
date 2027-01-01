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

function seedTestFixture() {
  const store = resetMockStore();
  const landlord = {
    id: "prof-landlord-1",
    userId: "user-landlord-1",
    role: "landlord" as const,
    name: "Arjun Mehta",
    phone: "+91 98765 43210",
    createdAt: new Date().toISOString(),
  };
  const tenant = {
    id: "prof-tenant-1",
    userId: "user-tenant-1",
    role: "tenant" as const,
    name: "Priya Sharma",
    phone: "+91 98111 22334",
    createdAt: new Date().toISOString(),
  };
  store.profiles.push(landlord, tenant);
  store.properties.push({
    id: "prop-1",
    ownerId: landlord.id,
    name: "Emerald Residency",
    address: "Koramangala, Bengaluru",
    propertyType: "apartment",
    createdAt: new Date().toISOString(),
  });
  store.units.push({
    id: "unit-204",
    propertyId: "prop-1",
    label: "Flat 204",
    status: "occupied",
    occupancyType: "entire_unit",
    createdAt: new Date().toISOString(),
  });
  store.leases.push({
    id: "lease-1",
    unitId: "unit-204",
    tenantId: tenant.id,
    rentAmount: toPaise(18500),
    deposit: toPaise(50000),
    dueDay: 5,
    includedUtilities: [],
    startDate: "2027-01-01",
    endDate: "2027-12-31",
    noticeDays: 30,
    status: "active",
    createdAt: new Date().toISOString(),
  });
  store.billingCycles.push({
    id: "cycle-2027-01",
    leaseId: "lease-1",
    period: "2027-01",
    subtotal: toPaise(20890),
    total: toPaise(20890),
    dueDate: "2027-01-05",
    status: "pending",
    createdAt: new Date().toISOString(),
  });
  store.charges.push({
    id: "chg-1",
    cycleId: "cycle-2027-01",
    category: "rent",
    description: "Rent",
    amount: toPaise(20890),
    status: "active",
    createdAt: new Date().toISOString(),
  });
  return { store, landlord, tenant };
}

describe("Money & Electricity Formula", () => {
  it("calculates units, rate, and fixed charge in integer paise", () => {
    const res = calculateElectricityBill({
      previous: 4275,
      current: 4455,
      ratePaise: toPaise(8),
      fixedChargePaise: toPaise(200),
    });

    expect(res.units).toBe(180);
    expect(res.billAmountPaise).toBe(164000);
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
      amount: 100.5,
      method: "upi",
    });
    expect(badPayment.success).toBe(false);
  });
});

describe("Permissions & Ledger Transitions", () => {
  beforeEach(() => {
    resetMockStore();
  });

  it("starts with an empty store when no demo data is seeded", () => {
    const store = resetMockStore();
    expect(store.profiles).toHaveLength(0);
    expect(store.properties).toHaveLength(0);
    expect(store.leases).toHaveLength(0);
  });

  it("enforces lease access for landlord and assigned tenant, and blocks other users", () => {
    const { store, landlord, tenant } = seedTestFixture();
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

  it("marks billing cycle paid once verified payments cover total", () => {
    const { store } = seedTestFixture();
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
