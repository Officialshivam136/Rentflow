import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMockStore } from "@/lib/mock-db";
import { MOCK_SESSION_COOKIE } from "@/lib/auth";

const loginSchema = z.object({
  role: z.enum(["landlord", "tenant"]),
  phone: z.string().trim().optional(),
  otp: z.string().trim().optional(),
  name: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid login payload", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { role, phone, otp, name } = parsed.data;

  // In mock mode, if OTP is provided, require 123456
  if (otp !== undefined && otp !== "" && otp !== "123456") {
    return NextResponse.json(
      { error: "Invalid OTP. Use 123456 for local demo mode." },
      { status: 401 }
    );
  }

  const store = getMockStore();
  let profile = store.profiles.find((p) => p.role === role);

  if (phone && phone.length >= 6) {
    const byPhone = store.profiles.find((p) => p.phone === phone && p.role === role);
    if (byPhone) {
      profile = byPhone;
    } else if (name && name.trim().length >= 2) {
      profile = {
        id: `prof-${Date.now()}`,
        userId: `user-${Date.now()}`,
        role,
        name: name.trim(),
        phone,
        createdAt: new Date().toISOString(),
      };
      store.profiles.push(profile);
    }
  }

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const response = NextResponse.json({ profile });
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
