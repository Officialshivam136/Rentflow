export type Role = "landlord" | "tenant";

export type PropertyType = "apartment" | "house" | "pg" | "room" | "commercial";
export type UnitStatus = "vacant" | "occupied" | "maintenance";
export type LeaseStatus = "pending_invite" | "active" | "ended";

export type CycleStatus = "draft" | "pending" | "paid" | "overdue" | "disputed";
export type ChargeCategory =
  | "rent"
  | "electricity"
  | "water"
  | "maintenance"
  | "parking"
  | "gas"
  | "other";

export type PaymentMethod = "upi" | "bank_transfer" | "cash" | "other";
export type PaymentStatus = "pending" | "verified" | "rejected" | "disputed";

export type DocumentCategory = "agreement" | "id_proof" | "receipt" | "notice" | "other";
export type DocumentVisibility = "shared" | "private";

export type RequestPriority = "low" | "medium" | "high" | "urgent";
export type RequestStatus = "open" | "in_progress" | "resolved" | "closed";

export interface Profile {
  id: string;
  userId: string;
  role: Role;
  name: string;
  phone: string;
  email?: string;
  password?: string;
  pan?: string;
  avatarUrl?: string;
  paymentQrUrl?: string;
  upiId?: string;
  bankAccountName?: string;
  createdAt: string;
}

export interface Property {
  id: string;
  ownerId: string;
  name: string;
  address: string;
  propertyType: PropertyType;
  createdAt: string;
}

export interface Unit {
  id: string;
  propertyId: string;
  label: string;
  floor?: string;
  occupancyType: string;
  status: UnitStatus;
  createdAt: string;
}

export interface CoTenant {
  id: string;
  name: string;
  phone?: string;
  sharePercent: number; // e.g., 50 for 50/50 split
  splitElectricity: boolean;
}

export interface Lease {
  id: string;
  unitId: string;
  tenantId: string | null;
  coTenants?: CoTenant[];
  inviteContact?: string;
  inviteToken?: string;
  inviteCode?: string;
  kycDocUrl?: string;
  rentAmount: number; // integer paise
  deposit: number; // integer paise
  dueDay: number; // 1..28
  lateFeePolicy?: string;
  includedUtilities: string[];
  startDate: string;
  endDate: string;
  noticeDays: number;
  status: LeaseStatus;
  createdAt: string;
}

export interface BillingCycle {
  id: string;
  leaseId: string;
  period: string; // YYYY-MM
  subtotal: number; // integer paise
  total: number; // integer paise
  dueDate: string;
  status: CycleStatus;
  submittedByRole?: Role;
  createdAt: string;
}

export interface Charge {
  id: string;
  cycleId: string;
  category: ChargeCategory;
  description: string;
  amount: number; // integer paise
  proofUrl?: string;
  note?: string;
  status: "active" | "waived" | "disputed";
  createdAt: string;
}

export interface MeterReading {
  id: string;
  leaseId: string;
  cycleId?: string;
  previous: number;
  current: number;
  units: number;
  rate: number; // integer paise per unit
  fixedCharge: number; // integer paise
  billAmount: number; // integer paise
  proofUrl?: string;
  submittedByRole?: Role;
  recordedAt: string;
}

export interface Payment {
  id: string;
  cycleId: string;
  amount: number; // integer paise
  method: PaymentMethod;
  reference?: string;
  proofUrl?: string;
  note?: string;
  paidAt: string;
  status: PaymentStatus;
  recordedBy: string;
  verifiedBy?: string;
  createdAt: string;
}

export interface DocumentItem {
  id: string;
  leaseId: string;
  uploadedBy: string;
  category: DocumentCategory;
  title: string;
  filePath: string;
  visibility: DocumentVisibility;
  createdAt: string;
}

export interface MaintenanceRequest {
  id: string;
  leaseId: string;
  category: string;
  title: string;
  description: string;
  imageUrl?: string;
  priority: RequestPriority;
  status: RequestStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "info" | "bill" | "payment" | "reminder" | "request";
  read: boolean;
  createdAt: string;
}

export interface Announcement {
  id: string;
  authorId: string;
  scope: "all_properties" | "property" | "floor" | "unit";
  propertyId?: string;
  floor?: string;
  unitId?: string;
  targetLabel: string;
  title: string;
  message: string;
  recipientTenantIds: string[];
  createdAt: string;
}

export interface AnnouncementRead {
  id: string;
  announcementId: string;
  tenantId: string;
  readAt: string;
}

export interface AuditLog {
  id: string;
  leaseId?: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}
