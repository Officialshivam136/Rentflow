import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { getMockStore, saveMockStore } from "@/lib/mock-db";
import { MOCK_SESSION_COOKIE } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getOtpStore } from "../send-otp/route";

const verifyOtpSchema = z.object({
  role: z.enum(["landlord", "tenant"]),
  email: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  name: z.string().trim().optional(),
  otp: z.string().trim().min(4, "OTP code is required"),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = verifyOtpSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid verification payload", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { role, email, phone, name, otp } = parsed.data;
  const inviteCode =
    typeof body?.inviteCode === "string" ? body.inviteCode.trim().toUpperCase() : "";
  const identifier = (email || phone || "").toLowerCase();

  if (isSupabaseConfigured() && email) {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: otp,
      type: "email",
    });
    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "Invalid or expired OTP" },
        { status: 401 }
      );
    }
  } else {
    const otpStore = getOtpStore();
    const pending = otpStore.get(identifier);
    const isMasterDemoOtp = otp === "123456";

    if (!isMasterDemoOtp) {
      if (!pending || pending.code !== otp || pending.expiresAt < Date.now()) {
        return NextResponse.json(
          { error: "Invalid or expired OTP. Please request a new code." },
          { status: 401 }
        );
      }
      otpStore.delete(identifier);
    }
  }

  const store = getMockStore();
  let profile = store.profiles.find(
    (p) =>
      p.role === role &&
      ((email && p.email?.toLowerCase() === email.toLowerCase()) ||
        (phone && p.phone === phone))
  );

  if (!profile) {
    if (name && name.trim().length >= 2) {
      profile = {
        id: `prof-${Date.now()}`,
        userId: `user-${Date.now()}`,
        role,
        name: name.trim(),
        phone: phone || "+91 90000 00000",
        email: email || undefined,
        createdAt: new Date().toISOString(),
      };
      store.profiles.push(profile);
      saveMockStore();
    } else {
      profile = store.profiles.find((p) => p.role === role);
    }
  }

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  // Auto-link tenant to lease if a valid Landlord Invite Code was provided
  if (role === "tenant" && inviteCode) {
    const matchedLease = store.leases.find(
      (l) => l.inviteCode?.toUpperCase() === inviteCode
    );
    if (matchedLease) {
      matchedLease.tenantId = profile.id;
    }
  }

  const response = NextResponse.json({ profile, verified: true });
  response.cookies.set(
    MOCK_SESSION_COOKIE,
    JSON.stringify({ profileId: profile.id, role: profile.role }),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    }
  );
  return response;
}
