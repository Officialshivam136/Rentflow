import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const sendOtpSchema = z.object({
  role: z.enum(["landlord", "tenant"]),
  email: z.string().trim().email("Valid email is required").optional(),
  phone: z.string().trim().min(6, "Valid phone is required").optional(),
  name: z.string().trim().optional(),
});

interface PendingOtp {
  code: string;
  role: "landlord" | "tenant";
  email?: string;
  phone?: string;
  name?: string;
  expiresAt: number;
}

const globalOtpStore = globalThis as unknown as {
  __rentflowPendingOtps?: Map<string, PendingOtp>;
};

export function getOtpStore(): Map<string, PendingOtp> {
  if (!globalOtpStore.__rentflowPendingOtps) {
    globalOtpStore.__rentflowPendingOtps = new Map();
  }
  return globalOtpStore.__rentflowPendingOtps;
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = sendOtpSchema.safeParse(body);

  if (!parsed.success || (!parsed.data.email && !parsed.data.phone)) {
    return NextResponse.json(
      { error: "Please provide a valid email or phone number." },
      { status: 400 }
    );
  }

  const { role, email, phone, name } = parsed.data;
  const identifier = (email || phone || "").toLowerCase();

  // If Supabase is configured and email is provided, trigger real Supabase Email OTP
  if (isSupabaseConfigured() && email) {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        data: { role, name, phone },
      },
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({
      sent: true,
      channel: "supabase_email",
      message: `Verification OTP sent to ${email}.`,
    });
  }

  // Local Mock Mode: generate a 6-digit OTP and store for 10 minutes
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const store = getOtpStore();
  store.set(identifier, {
    code,
    role,
    email,
    phone,
    name,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });

  return NextResponse.json({
    sent: true,
    channel: "local_mock",
    message: `OTP sent to ${email || phone}.`,
    devOtpPreview: code,
  });
}
