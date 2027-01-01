import fs from "fs";
import path from "path";
import {
  Announcement,
  AnnouncementRead,
  AuditLog,
  BillingCycle,
  Charge,
  DocumentItem,
  Lease,
  MaintenanceRequest,
  MeterReading,
  NotificationItem,
  Payment,
  Profile,
  Property,
  Unit,
} from "./types";
import { toPaise } from "./money";

export interface MockStore {
  profiles: Profile[];
  properties: Property[];
  units: Unit[];
  leases: Lease[];
  billingCycles: BillingCycle[];
  charges: Charge[];
  meterReadings: MeterReading[];
  payments: Payment[];
  documents: DocumentItem[];
  requests: MaintenanceRequest[];
  notifications: NotificationItem[];
  announcements: Announcement[];
  announcementReads: AnnouncementRead[];
  auditLogs: AuditLog[];
}

function createSeedStore(): MockStore {
  const landlordProfile: Profile = {
    id: "prof-landlord-1",
    userId: "user-landlord-1",
    role: "landlord",
    name: "Arjun Mehta",
    phone: "+91 98765 43210",
    email: "arjun.mehta@rentflow.demo",
    pan: "AAAPM4821K",
    createdAt: "2026-10-01T09:00:00Z",
  };

  const tenantProfile: Profile = {
    id: "prof-tenant-1",
    userId: "user-tenant-1",
    role: "tenant",
    name: "Priya Sharma",
    phone: "+91 98111 22334",
    email: "priya.sharma@rentflow.demo",
    createdAt: "2026-10-05T10:30:00Z",
  };

  const tenant2: Profile = {
    id: "prof-tenant-2",
    userId: "user-tenant-2",
    role: "tenant",
    name: "Rohan Verma",
    phone: "+91 98220 44556",
    email: "rohan.verma@rentflow.demo",
    createdAt: "2026-10-08T11:00:00Z",
  };

  const tenant3: Profile = {
    id: "prof-tenant-3",
    userId: "user-tenant-3",
    role: "tenant",
    name: "Ananya Iyer",
    phone: "+91 98331 66778",
    email: "ananya.iyer@rentflow.demo",
    createdAt: "2026-10-12T12:00:00Z",
  };

  const tenant4: Profile = {
    id: "prof-tenant-4",
    userId: "user-tenant-4",
    role: "tenant",
    name: "Karthik Nair",
    phone: "+91 98442 88990",
    email: "karthik.nair@rentflow.demo",
    createdAt: "2026-11-02T09:30:00Z",
  };

  const property1: Property = {
    id: "prop-1",
    ownerId: landlordProfile.id,
    name: "Emerald Residency",
    address: "42, 4th Block, Koramangala, Bengaluru 560034",
    propertyType: "apartment",
    createdAt: "2026-10-01T09:15:00Z",
  };

  const unit1: Unit = {
    id: "unit-204",
    propertyId: property1.id,
    label: "Flat 204 (2BHK)",
    floor: "2nd Floor",
    occupancyType: "entire_unit",
    status: "occupied",
    createdAt: "2026-10-01T09:20:00Z",
  };

  const unit2: Unit = {
    id: "unit-301",
    propertyId: property1.id,
    label: "Flat 301 (1BHK)",
    floor: "3rd Floor",
    occupancyType: "entire_unit",
    status: "occupied",
    createdAt: "2026-10-01T09:25:00Z",
  };

  const unit3: Unit = {
    id: "unit-102",
    propertyId: property1.id,
    label: "Flat 102 (Studio)",
    floor: "1st Floor",
    occupancyType: "entire_unit",
    status: "occupied",
    createdAt: "2026-10-01T09:30:00Z",
  };

  const unit4: Unit = {
    id: "unit-4b",
    propertyId: property1.id,
    label: "Room 4B (Shared)",
    floor: "4th Floor",
    occupancyType: "room",
    status: "occupied",
    createdAt: "2026-10-01T09:35:00Z",
  };

  const lease1: Lease = {
    id: "lease-1",
    unitId: unit1.id,
    tenantId: tenantProfile.id,
    rentAmount: toPaise(18500),
    deposit: toPaise(50000),
    dueDay: 5,
    lateFeePolicy: "₹200 per day after the 7th of the month",
    includedUtilities: ["Common area cleaning"],
    startDate: "2026-11-01",
    endDate: "2027-10-31",
    noticeDays: 30,
    status: "active",
    createdAt: "2026-10-20T12:00:00Z",
  };

  const lease2: Lease = {
    id: "lease-2",
    unitId: unit2.id,
    tenantId: tenant2.id,
    rentAmount: toPaise(13000),
    deposit: toPaise(30000),
    dueDay: 5,
    includedUtilities: ["Water"],
    startDate: "2026-10-15",
    endDate: "2027-10-14",
    noticeDays: 30,
    status: "active",
    createdAt: "2026-10-10T10:00:00Z",
  };

  const lease3: Lease = {
    id: "lease-3",
    unitId: unit3.id,
    tenantId: tenant3.id,
    rentAmount: toPaise(10500),
    deposit: toPaise(25000),
    dueDay: 1,
    includedUtilities: [],
    startDate: "2026-10-01",
    endDate: "2027-09-30",
    noticeDays: 30,
    status: "active",
    createdAt: "2026-10-01T10:00:00Z",
  };

  const lease4: Lease = {
    id: "lease-4",
    unitId: unit4.id,
    tenantId: tenant4.id,
    rentAmount: toPaise(7500),
    deposit: toPaise(15000),
    dueDay: 5,
    includedUtilities: ["Wi-Fi"],
    startDate: "2026-11-01",
    endDate: "2027-10-31",
    noticeDays: 30,
    status: "active",
    createdAt: "2026-11-01T10:00:00Z",
  };

  const cycleDec: BillingCycle = {
    id: "cycle-2026-12",
    leaseId: lease1.id,
    period: "2026-12",
    subtotal: toPaise(20320),
    total: toPaise(20320),
    dueDate: "2026-12-05",
    status: "paid",
    createdAt: "2026-12-01T06:00:00Z",
  };

  const cycleJan: BillingCycle = {
    id: "cycle-2027-01",
    leaseId: lease1.id,
    period: "2027-01",
    subtotal: toPaise(20890),
    total: toPaise(20890),
    dueDate: "2027-01-05",
    status: "pending",
    createdAt: "2027-01-01T06:00:00Z",
  };

  const cycleJan2: BillingCycle = {
    id: "cycle-2027-01-l2",
    leaseId: lease2.id,
    period: "2027-01",
    subtotal: toPaise(13950),
    total: toPaise(13950),
    dueDate: "2027-01-05",
    status: "paid",
    createdAt: "2027-01-01T06:00:00Z",
  };

  const cycleJan3: BillingCycle = {
    id: "cycle-2027-01-l3",
    leaseId: lease3.id,
    period: "2027-01",
    subtotal: toPaise(11420),
    total: toPaise(11420),
    dueDate: "2027-01-01",
    status: "overdue",
    createdAt: "2027-01-01T06:00:00Z",
  };

  const cycleJan4: BillingCycle = {
    id: "cycle-2027-01-l4",
    leaseId: lease4.id,
    period: "2027-01",
    subtotal: toPaise(8200),
    total: toPaise(8200),
    dueDate: "2027-01-05",
    status: "pending",
    createdAt: "2027-01-01T06:00:00Z",
  };

  const charges: Charge[] = [
    {
      id: "chg-dec-rent",
      cycleId: cycleDec.id,
      category: "rent",
      description: "Monthly Rent — December 2026",
      amount: toPaise(18500),
      status: "active",
      createdAt: "2026-12-01T06:00:00Z",
    },
    {
      id: "chg-dec-elec",
      cycleId: cycleDec.id,
      category: "electricity",
      description: "Electricity (155 units × ₹8 + ₹180 fixed)",
      amount: toPaise(1420),
      note: "Meter reading 4120 → 4275",
      status: "active",
      createdAt: "2026-12-01T08:30:00Z",
    },
    {
      id: "chg-dec-water",
      cycleId: cycleDec.id,
      category: "water",
      description: "Tanker & Cauvery water share",
      amount: toPaise(400),
      status: "active",
      createdAt: "2026-12-01T08:35:00Z",
    },
    {
      id: "chg-jan-rent",
      cycleId: cycleJan.id,
      category: "rent",
      description: "Monthly Rent — January 2027",
      amount: toPaise(18500),
      status: "active",
      createdAt: "2027-01-01T06:00:00Z",
    },
    {
      id: "chg-jan-elec",
      cycleId: cycleJan.id,
      category: "electricity",
      description: "Electricity (180 units × ₹8 + ₹200 fixed)",
      amount: toPaise(1640),
      note: "Meter reading 4275 → 4455",
      status: "active",
      createdAt: "2027-01-01T07:45:00Z",
    },
    {
      id: "chg-jan-maint",
      cycleId: cycleJan.id,
      category: "maintenance",
      description: "Society maintenance & lift AMC",
      amount: toPaise(750),
      status: "active",
      createdAt: "2027-01-01T07:50:00Z",
    },
    {
      id: "chg-jan2-rent",
      cycleId: cycleJan2.id,
      category: "rent",
      description: "Monthly Rent — January 2027",
      amount: toPaise(13000),
      status: "active",
      createdAt: "2027-01-01T06:00:00Z",
    },
    {
      id: "chg-jan2-elec",
      cycleId: cycleJan2.id,
      category: "electricity",
      description: "Electricity (100 units × ₹8 + ₹150 fixed)",
      amount: toPaise(950),
      status: "active",
      createdAt: "2027-01-01T07:00:00Z",
    },
    {
      id: "chg-jan3-rent",
      cycleId: cycleJan3.id,
      category: "rent",
      description: "Monthly Rent — January 2027",
      amount: toPaise(10500),
      status: "active",
      createdAt: "2027-01-01T06:00:00Z",
    },
    {
      id: "chg-jan3-elec",
      cycleId: cycleJan3.id,
      category: "electricity",
      description: "Electricity (95 units × ₹8 + ₹160 fixed)",
      amount: toPaise(920),
      status: "active",
      createdAt: "2027-01-01T07:00:00Z",
    },
    {
      id: "chg-jan4-rent",
      cycleId: cycleJan4.id,
      category: "rent",
      description: "Monthly Rent — January 2027",
      amount: toPaise(7500),
      status: "active",
      createdAt: "2027-01-01T06:00:00Z",
    },
    {
      id: "chg-jan4-elec",
      cycleId: cycleJan4.id,
      category: "electricity",
      description: "Electricity share (70 units × ₹8 + ₹140 fixed)",
      amount: toPaise(700),
      status: "active",
      createdAt: "2027-01-01T07:00:00Z",
    },
  ];

  const meterReadings: MeterReading[] = [
    {
      id: "mr-dec",
      leaseId: lease1.id,
      cycleId: cycleDec.id,
      previous: 4120,
      current: 4275,
      units: 155,
      rate: toPaise(8),
      fixedCharge: toPaise(180),
      billAmount: toPaise(1420),
      submittedByRole: "tenant",
      recordedAt: "2026-12-01T08:30:00Z",
    },
    {
      id: "mr-jan",
      leaseId: lease1.id,
      cycleId: cycleJan.id,
      previous: 4275,
      current: 4455,
      units: 180,
      rate: toPaise(8),
      fixedCharge: toPaise(200),
      billAmount: toPaise(1640),
      submittedByRole: "tenant",
      recordedAt: "2027-01-01T07:45:00Z",
    },
  ];

  const payments: Payment[] = [
    {
      id: "pay-dec-1",
      cycleId: cycleDec.id,
      amount: toPaise(20320),
      method: "upi",
      reference: "UPI/634910284712",
      note: "Paid via GPay",
      paidAt: "2026-12-04T14:20:00Z",
      status: "verified",
      recordedBy: tenantProfile.id,
      verifiedBy: landlordProfile.id,
      createdAt: "2026-12-04T14:20:00Z",
    },
    {
      id: "pay-jan-l2",
      cycleId: cycleJan2.id,
      amount: toPaise(13950),
      method: "upi",
      reference: "UPI/710023948111",
      note: "Paid via PhonePe",
      paidAt: "2027-01-02T11:15:00Z",
      status: "verified",
      recordedBy: tenant2.id,
      verifiedBy: landlordProfile.id,
      createdAt: "2027-01-02T11:15:00Z",
    },
    {
      id: "pay-jan-l4",
      cycleId: cycleJan4.id,
      amount: toPaise(8200),
      method: "bank_transfer",
      reference: "IMPS/88492019283",
      note: "Transferred, awaiting landlord check",
      paidAt: "2027-01-03T09:40:00Z",
      status: "pending",
      recordedBy: tenant4.id,
      createdAt: "2027-01-03T09:40:00Z",
    },
  ];

  const documents: DocumentItem[] = [
    {
      id: "doc-1",
      leaseId: lease1.id,
      uploadedBy: landlordProfile.id,
      category: "agreement",
      title: "Signed 11-Month Rental Agreement (2026–2027)",
      filePath: "/demo/rental-agreement-204.pdf",
      visibility: "shared",
      createdAt: "2026-10-25T11:00:00Z",
    },
    {
      id: "doc-2",
      leaseId: lease1.id,
      uploadedBy: tenantProfile.id,
      category: "id_proof",
      title: "Tenant Aadhaar & Employment Verification (Private)",
      filePath: "/demo/tenant-id-private.pdf",
      visibility: "private",
      createdAt: "2026-10-26T09:15:00Z",
    },
    {
      id: "doc-3",
      leaseId: lease1.id,
      uploadedBy: landlordProfile.id,
      category: "receipt",
      title: "December 2026 Verified Rent Receipt",
      filePath: "/demo/receipt-dec-2026.pdf",
      visibility: "shared",
      createdAt: "2026-12-04T16:00:00Z",
    },
  ];

  const requests: MaintenanceRequest[] = [
    {
      id: "req-1",
      leaseId: lease1.id,
      category: "Plumbing",
      title: "Kitchen sink tap slow drip",
      description: "The cold water mixer tap in the kitchen drips continuously even when closed tightly.",
      priority: "medium",
      status: "in_progress",
      createdBy: tenantProfile.id,
      createdAt: "2026-12-28T10:00:00Z",
      updatedAt: "2026-12-29T15:30:00Z",
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: "notif-1",
      userId: tenantProfile.id,
      title: "January 2027 Statement Ready",
      message: "Your bill for ₹20,890 is due on 5 Jan 2027.",
      type: "bill",
      read: false,
      createdAt: "2027-01-01T08:00:00Z",
    },
    {
      id: "notif-2",
      userId: landlordProfile.id,
      title: "January Cycle Opened",
      message: "Flat 204 (Priya Sharma) — ₹20,890 pending for Jan 2027.",
      type: "info",
      read: false,
      createdAt: "2027-01-01T08:00:00Z",
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: "aud-1",
      leaseId: lease1.id,
      actorId: landlordProfile.id,
      actorName: landlordProfile.name,
      action: "VERIFIED_PAYMENT",
      entityType: "payment",
      entityId: "pay-dec-1",
      metadata: { amountPaise: toPaise(20320), period: "2026-12" },
      createdAt: "2026-12-04T16:00:00Z",
    },
    {
      id: "aud-2",
      leaseId: lease1.id,
      actorId: landlordProfile.id,
      actorName: landlordProfile.name,
      action: "RECORDED_METER_READING",
      entityType: "meter_reading",
      entityId: "mr-jan",
      metadata: { units: 180, billAmountPaise: toPaise(1640) },
      createdAt: "2027-01-01T07:45:00Z",
    },
  ];

  const announcements: Announcement[] = [
    {
      id: "ann-1",
      authorId: landlordProfile.id,
      scope: "property",
      propertyId: property1.id,
      targetLabel: "Emerald Residency",
      title: "Overhead Water Tank Cleaning",
      message:
        "Water supply will be paused tomorrow between 10:00 AM and 1:00 PM for scheduled tank cleaning.",
      recipientTenantIds: [tenantProfile.id, tenant2.id, tenant3.id, tenant4.id],
      createdAt: "2027-01-01T09:00:00Z",
    },
  ];

  const announcementReads: AnnouncementRead[] = [
    {
      id: "ann-read-1",
      announcementId: "ann-1",
      tenantId: tenantProfile.id,
      readAt: "2027-01-01T09:30:00Z",
    },
    {
      id: "ann-read-2",
      announcementId: "ann-1",
      tenantId: tenant2.id,
      readAt: "2027-01-01T10:15:00Z",
    },
  ];

  return {
    profiles: [landlordProfile, tenantProfile, tenant2, tenant3, tenant4],
    properties: [property1],
    units: [unit1, unit2, unit3, unit4],
    leases: [lease1, lease2, lease3, lease4],
    billingCycles: [cycleJan, cycleJan2, cycleJan3, cycleJan4, cycleDec],
    charges,
    meterReadings,
    payments,
    documents,
    requests,
    notifications,
    announcements,
    announcementReads,
    auditLogs,
  };
}

const globalForMock = globalThis as unknown as { __rentflowMockStore?: MockStore };
const DB_FILE_PATH = path.join(process.cwd(), "data", "rentflow-db.json");

function loadFromDisk(): MockStore | null {
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const raw = fs.readFileSync(DB_FILE_PATH, "utf-8");
      return JSON.parse(raw) as MockStore;
    }
  } catch {
    // Ignore disk read errors in serverless/read-only environments
  }
  return null;
}

export function saveMockStore(): void {
  try {
    if (!globalForMock.__rentflowMockStore) return;
    fs.mkdirSync(path.dirname(DB_FILE_PATH), { recursive: true });
    fs.writeFileSync(
      DB_FILE_PATH,
      JSON.stringify(globalForMock.__rentflowMockStore, null, 2),
      "utf-8"
    );
  } catch {
    // Ignore disk write errors in serverless/read-only environments
  }
}

export function getMockStore(): MockStore {
  if (!globalForMock.__rentflowMockStore) {
    globalForMock.__rentflowMockStore = loadFromDisk() ?? createSeedStore();
    saveMockStore();
  }
  return globalForMock.__rentflowMockStore;
}

export function resetMockStore(): MockStore {
  globalForMock.__rentflowMockStore = createSeedStore();
  saveMockStore();
  return globalForMock.__rentflowMockStore;
}

export function recalculateCycleTotals(store: MockStore, cycleId: string): BillingCycle | null {
  const cycle = store.billingCycles.find((c) => c.id === cycleId);
  if (!cycle) return null;

  const activeCharges = store.charges.filter(
    (c) => c.cycleId === cycleId && c.status === "active"
  );
  const total = activeCharges.reduce((sum, c) => sum + c.amount, 0);
  cycle.subtotal = total;
  cycle.total = total;

  const verifiedPaid = store.payments
    .filter((p) => p.cycleId === cycleId && p.status === "verified")
    .reduce((sum, p) => sum + p.amount, 0);

  if (total > 0 && verifiedPaid >= total) {
    cycle.status = "paid";
  } else if (cycle.status === "paid") {
    cycle.status = "pending";
  }

  saveMockStore();
  return cycle;
}

export function addAuditLog(
  store: MockStore,
  entry: Omit<AuditLog, "id" | "createdAt">
): AuditLog {
  const log: AuditLog = {
    ...entry,
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  store.auditLogs.unshift(log);
  saveMockStore();
  return log;
}

export function addNotification(
  store: MockStore,
  entry: Omit<NotificationItem, "id" | "createdAt" | "read">
): NotificationItem {
  const notif: NotificationItem = {
    ...entry,
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    read: false,
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(notif);
  saveMockStore();
  return notif;
}

export function canAccessLease(store: MockStore, profile: Profile, leaseId: string): boolean {
  const lease = store.leases.find((l) => l.id === leaseId);
  if (!lease) return false;
  if (profile.role === "tenant") {
    return lease.tenantId === profile.id;
  }
  const unit = store.units.find((u) => u.id === lease.unitId);
  if (!unit) return false;
  const property = store.properties.find((p) => p.id === unit.propertyId);
  return property?.ownerId === profile.id;
}
