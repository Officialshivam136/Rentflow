import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMockStore, saveMockStore } from "@/lib/mock-db";
import { MOCK_SESSION_COOKIE } from "@/lib/auth";

const loginSchema = z.object({
  role: z.enum(["landlord", "tenant"]),
  username: z.string().trim().min(2, "Username or email is required"),
  password: z.string().min(4, "Password must be at least 4 characters"),
  name: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  mode: z.enum(["login", "register"]).default("login"),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid login payload" },
      { status: 400 }
    );
  }

  const { role, username, password, name, phone, mode } = parsed.data;
  const normalized = username.toLowerCase();
  const store = getMockStore();

  let profile = store.profiles.find(
    (p) =>
      p.role === role &&
      (p.email?.toLowerCase() === normalized ||
        p.name.toLowerCase() === normalized ||
        p.phone === username)
  );

  if (mode === "register") {
    if (profile) {
      return NextResponse.json(
        { error: "An account with this username/email already exists. Please sign in." },
        { status: 409 }
      );
    }
    profile = {
      id: `prof-${Date.now()}`,
      userId: `user-${Date.now()}`,
      role,
      name: name?.trim() || username,
      phone: phone?.trim() || "",
      email: username.includes("@") ? username : undefined,
      password,
      createdAt: new Date().toISOString(),
    };
    store.profiles.push(profile);
    saveMockStore();
  } else {
    if (!profile) {
      return NextResponse.json(
        { error: "Account not found. Switch to Create Account to register." },
        { status: 401 }
      );
    }
    if (profile.password && profile.password !== password) {
      return NextResponse.json(
        { error: "Incorrect password." },
        { status: 401 }
      );
    }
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
