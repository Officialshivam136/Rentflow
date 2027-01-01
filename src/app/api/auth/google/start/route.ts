import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const role =
    request.nextUrl.searchParams.get("role") === "tenant" ? "tenant" : "landlord";
  const clientId = process.env.GOOGLE_CLIENT_ID;

  const origin = request.nextUrl.origin;
  if (!clientId) {
    return NextResponse.redirect(
      `${origin}/${role}?error=${encodeURIComponent(
        "Google OAuth not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local"
      )}`
    );
  }

  const redirectUri = `${origin}/api/auth/google/callback`;
  const state = Buffer.from(JSON.stringify({ role })).toString("base64url");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  return NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
}
