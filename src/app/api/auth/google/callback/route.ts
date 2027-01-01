import { NextRequest, NextResponse } from "next/server";
import { getMockStore, saveMockStore } from "@/lib/mock-db";
import { MOCK_SESSION_COOKIE } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  const stateRaw = request.nextUrl.searchParams.get("state");

  let role: "landlord" | "tenant" = "landlord";
  if (stateRaw) {
    try {
      const decoded = JSON.parse(
        Buffer.from(stateRaw, "base64url").toString("utf-8")
      ) as { role?: string };
      if (decoded.role === "tenant") role = "tenant";
    } catch {
      // default landlord
    }
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/${role}?error=${encodeURIComponent("Google sign-in was cancelled.")}`
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${origin}/${role}?error=${encodeURIComponent("Google OAuth credentials missing.")}`
    );
  }

  const redirectUri = `${origin}/api/auth/google/callback`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(
      `${origin}/${role}?error=${encodeURIComponent("Failed to verify Google token.")}`
    );
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return NextResponse.redirect(
      `${origin}/${role}?error=${encodeURIComponent("Missing Google access token.")}`
    );
  }

  const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!userRes.ok) {
    return NextResponse.redirect(
      `${origin}/${role}?error=${encodeURIComponent("Failed to fetch Google profile.")}`
    );
  }

  const googleUser = (await userRes.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  if (!googleUser.email || !googleUser.email_verified) {
    return NextResponse.redirect(
      `${origin}/${role}?error=${encodeURIComponent("Google email is not verified.")}`
    );
  }

  const store = getMockStore();
  let profile = store.profiles.find(
    (p) =>
      p.role === role &&
      p.email?.toLowerCase() === googleUser.email!.toLowerCase()
  );

  if (!profile) {
    profile = {
      id: `prof-${Date.now()}`,
      userId: `google-${googleUser.sub || Date.now()}`,
      role,
      name: googleUser.name || googleUser.email.split("@")[0],
      phone: "",
      email: googleUser.email,
      avatarUrl: googleUser.picture,
      createdAt: new Date().toISOString(),
    };
    store.profiles.push(profile);
    saveMockStore();
  }

  const response = NextResponse.redirect(`${origin}/dashboard`);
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
