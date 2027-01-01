import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { isMockMode } from "@/lib/supabase/config";

export async function GET() {
  const profile = await getCurrentProfile();
  return NextResponse.json({
    authenticated: Boolean(profile),
    profile,
    mockMode: isMockMode(),
  });
}
