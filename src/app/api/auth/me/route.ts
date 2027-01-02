import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { getMongoClient } from "@/lib/mongodb";
import { isMockMode } from "@/lib/supabase/config";

export async function GET() {
  const profile = await getCurrentProfile();
  return NextResponse.json({
    authenticated: Boolean(profile),
    profile,
    mockMode: isMockMode(),
  });
}

export async function DELETE() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const client = await getMongoClient();
  if (client) {
    await client.db().collection("profiles").deleteOne({ id: profile.id });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete("rentflow_session");
  res.cookies.delete("rentflow_role");
  return res;
}
