import { z } from "zod";

export const paiseSchema = z
  .number()
  .int("Amount must be an integer in paise")
  .min(0, "Amount cannot be negative");

export const positivePaiseSchema = z
  .number()
  .int("Amount must be an integer in paise")
  .positive("Amount must be greater than zero");

export const createPropertySchema = z.object({
  name: z.string().trim().min(2, "Property name is required").max(120),
  address: z.string().trim().min(4, "Address is required").max(300),
  propertyType: z.enum(["apartment", "house", "pg", "room", "commercial"]),
  unitLabel: z.string().trim().min(1, "Initial unit label is required").max(60).optional(),
});

export const inviteTenantSchema = z.object({
  unitId: z.string().min(1, "Unit is required"),
  contact: z.string().trim().min(5, "Phone or email is required"),
});

export const createLeaseSchema = z.object({
  unitId: z.string().min(1),
  tenantId: z.string().nullable().optional(),
  inviteContact: z.string().trim().optional(),
  rentAmount: paiseSchema,
  deposit: paiseSchema.default(0),
  dueDay: z.number().int().min(1).max(28),
  lateFeePolicy: z.string().max(200).optional(),
  includedUtilities: z.array(z.string()).default([]),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  noticeDays: z.number().int().min(0).max(365).default(30),
});

export const createBillingCycleSchema = z.object({
  leaseId: z.string().min(1),
  period: z.string().regex(/^\d{4}-\d{2}$/, "Period must be YYYY-MM"),
  dueDate: z.string().min(8),
});

export const createChargeSchema = z.object({
  category: z.enum(["rent", "electricity", "water", "maintenance", "parking", "gas", "other"]),
  description: z.string().trim().min(2).max(200),
  amount: paiseSchema,
  proofUrl: z.string().optional(),
  note: z.string().max(300).optional(),
});

export const meterCalculateSchema = z
  .object({
    leaseId: z.string().min(1),
    cycleId: z.string().optional(),
    previous: z.number().int().min(0),
    current: z.number().int().min(0),
    rate: paiseSchema,
    fixedCharge: paiseSchema.default(0),
    proofUrl: z.string().optional(),
    saveToCycle: z.boolean().default(false),
  })
  .refine((data) => data.current >= data.previous, {
    message: "Current reading must be greater than or equal to previous reading",
    path: ["current"],
  });

export const createPaymentSchema = z.object({
  cycleId: z.string().min(1),
  amount: positivePaiseSchema,
  method: z.enum(["upi", "bank_transfer", "cash", "other"]),
  reference: z.string().trim().max(120).optional(),
  proofUrl: z.string().optional(),
  note: z.string().max(300).optional(),
  paidAt: z.string().optional(),
});

export const updatePaymentStatusSchema = z.object({
  status: z.enum(["verified", "rejected", "disputed"]),
  note: z.string().max(300).optional(),
});

export const createRequestSchema = z.object({
  leaseId: z.string().min(1),
  category: z.string().trim().min(2).max(60),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(1000),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  imageUrl: z.string().optional(),
});

export const updateRequestStatusSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]),
});

export const createDocumentSchema = z.object({
  leaseId: z.string().min(1),
  category: z.enum(["agreement", "id_proof", "receipt", "notice", "other"]),
  title: z.string().trim().min(2).max(140),
  filePath: z.string().min(1),
  visibility: z.enum(["shared", "private"]).default("shared"),
});

export const mergeCoTenantSchema = z.object({
  name: z.string().trim().min(2, "Roommate name is required").max(80),
  phone: z.string().trim().max(25).optional(),
  sharePercent: z.number().int().min(1).max(99).default(50),
  splitElectricity: z.boolean().default(true),
});
