import fs from "fs";
import path from "path";
import { saveStoreToMongo } from "./mongodb";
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
  return {
    profiles: [],
    properties: [],
    units: [],
    leases: [],
    billingCycles: [],
    charges: [],
    meterReadings: [],
    payments: [],
    documents: [],
    requests: [],
    notifications: [],
    announcements: [],
    announcementReads: [],
    auditLogs: [],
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
  if (globalForMock.__rentflowMockStore) {
    void saveStoreToMongo(globalForMock.__rentflowMockStore);
  }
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
  const store = globalForMock.__rentflowMockStore;
  if (!Array.isArray(store.announcements)) {
    store.announcements = [];
  }
  if (!Array.isArray(store.announcementReads)) {
    store.announcementReads = [];
  }
  return store;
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
