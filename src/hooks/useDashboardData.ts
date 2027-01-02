"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
} from "@/lib/types";

export interface DashboardPayload {
  profile: Profile;
  summary: {
    totalDuePaise: number;
    totalPaidPaise: number;
    overduePaise: number;
    openRequestsCount: number;
    unreadNotificationsCount: number;
  };
  properties: Property[];
  units: Unit[];
  leases: Lease[];
  profiles: Array<{ id: string; name: string; role: string; phone: string; pan?: string; paymentQrUrl?: string; upiId?: string; bankAccountName?: string }>;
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

export function useDashboardData() {
  const router = useRouter();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/");
        return;
      }
      if (!res.ok) {
        throw new Error("Failed to load dashboard data");
      }
      const json = (await res.json()) as DashboardPayload;
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/dashboard", { cache: "no-store" });
        if (!active) return;
        if (res.status === 401) {
          router.push("/");
          return;
        }
        if (!res.ok) {
          throw new Error("Failed to load dashboard data");
        }
        const json = (await res.json()) as DashboardPayload;
        if (active) {
          setData(json);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Unknown error");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  return { data, loading, error, refresh };
}
