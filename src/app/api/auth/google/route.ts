import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMockStore, saveMockStore } from "@/lib/mock-db";
import { MOCK_SESSION_COOKIE } from "@/lib/auth";

const googleAuthSchema = z.object({
  role: z.enum(["landlord", "tenant"]),
  email: z.string().trim().email("Valid Google email is required"),
  name: z.string().trim().min(2).optional(),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = googleAuthSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid Google email." },
      { status: 400 }
    );
  }

  const { role, email, name } = parsed.data;
  const store = getMockStore();
  let profile = store.profiles.find(
    (p) => p.role === role && p.email?.toLowerCase() === email.toLowerCase()
  );

  if (!profile) {
    profile = {
      id: `prof-${Date.now()}`,
      userId: `google-${Date.now()}`,
      role,
      name: name?.trim() || email.split("@")[0],
      phone: "",
      email,
      createdAt: new Date().toISOString(),
    };
    store.profiles.push(profile);
    saveMockStore();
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
