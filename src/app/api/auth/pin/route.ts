import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMockStore, saveMockStore } from "@/lib/mock-db";
import { MOCK_SESSION_COOKIE } from "@/lib/auth";

const pinActionSchema = z.object({
  role: z.enum(["landlord", "tenant"]).optional().default("landlord"),
  action: z.enum(["setup", "verify", "reset"]),
  pin: z.string().regex(/^\d{4}$/, "PIN must be exactly 4 digits"),
  name: z.string().trim().optional(),
  phone: z.string().trim().optional(),
});

export async function GET(request: NextRequest) {
  const roleParam = request.nextUrl.searchParams.get("role") === "tenant" ? "tenant" : "landlord";
  const store = getMockStore();
  const target =
    store.profiles.find((p) => p.role === roleParam && Boolean(p.password)) ??
    store.profiles.find((p) => p.role === roleParam);
  return NextResponse.json({
    hasPin: Boolean(target?.password),
    landlordName: target?.name ?? null,
    userName: target?.name ?? null,
  });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = pinActionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid 4-digit PIN" },
      { status: 400 }
    );
  }

  const { role, action, pin, name, phone } = parsed.data;
  const store = getMockStore();
  let landlord = store.profiles.find((p) => p.role === role);

  if (action === "setup") {
    if (!landlord) {
      landlord = {
        id: `prof-${role}-${Date.now()}`,
        userId: `user-${role}-${Date.now()}`,
        role,
        name: name?.trim() || (role === "tenant" ? "Tenant" : "Landlord"),
        phone: phone?.trim() || "",
        password: pin,
        createdAt: new Date().toISOString(),
      };
      store.profiles.push(landlord);
    } else {
      if (name?.trim()) landlord.name = name.trim();
      if (phone?.trim()) landlord.phone = phone.trim();
      landlord.password = pin;
    }
    saveMockStore();
  } else if (action === "verify") {
    const matched = store.profiles.find(
      (p) => p.role === role && p.password === pin
    );
    if (!matched) {
      const anyWithPin = store.profiles.some(
        (p) => p.role === role && Boolean(p.password)
      );
      return NextResponse.json(
        {
          error: anyWithPin
            ? "Incorrect 4-digit PIN."
            : "No PIN set yet. Please register your 4-digit PIN.",
        },
        { status: anyWithPin ? 401 : 404 }
      );
    }
    landlord = matched;
  } else if (action === "reset") {
    if (!landlord) {
      return NextResponse.json({ error: "Landlord account not found." }, { status: 404 });
    }
    const cleanInputPhone = (phone || "").replace(/[^\d]/g, "");
    const cleanStoredPhone = (landlord.phone || "").replace(/[^\d]/g, "");
    if (
      cleanStoredPhone &&
      (!cleanInputPhone || !cleanStoredPhone.endsWith(cleanInputPhone.slice(-6)))
    ) {
      return NextResponse.json(
        { error: "Mobile number does not match our records." },
        { status: 401 }
      );
    }
    landlord.password = pin;
    saveMockStore();
  }

  const response = NextResponse.json({ ok: true, profile: landlord });
  response.cookies.set(
    MOCK_SESSION_COOKIE,
    JSON.stringify({ profileId: landlord!.id, role }),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    }
  );
  return response;
}
