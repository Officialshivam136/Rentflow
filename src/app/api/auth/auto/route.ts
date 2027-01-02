import { NextRequest, NextResponse } from "next/server";
import { getMockStore, saveMockStore } from "@/lib/mock-db";
import { MOCK_SESSION_COOKIE } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const role =
    request.nextUrl.searchParams.get("role") === "tenant" ? "tenant" : "landlord";
  const store = getMockStore();

  let profile = store.profiles.find((p) => p.role === role);
  if (!profile) {
    profile = {
      id: `prof-${role}-${Date.now()}`,
      userId: `user-${role}-${Date.now()}`,
      role,
      name: role === "landlord" ? "Landlord" : "Tenant",
      phone: "",
      createdAt: new Date().toISOString(),
    };
    store.profiles.push(profile);
    saveMockStore();
  }

  const response = NextResponse.redirect(`${request.nextUrl.origin}/dashboard`);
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
