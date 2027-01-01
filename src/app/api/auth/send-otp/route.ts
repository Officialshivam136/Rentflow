import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import nodemailer from "nodemailer";

const sendOtpSchema = z.object({
  role: z.enum(["landlord", "tenant"]),
  email: z.string().trim().email("Valid email address is required"),
  phone: z.string().trim().optional(),
  name: z.string().trim().optional(),
});

interface PendingOtp {
  code: string;
  role: "landlord" | "tenant";
  email: string;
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

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a valid email address." },
      { status: 400 }
    );
  }

  const { role, email, phone, name } = parsed.data;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpUser || !smtpPass) {
    return NextResponse.json(
      {
        error:
          "Email service not configured. Please add SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS to .env.local.",
      },
      { status: 503 }
    );
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const store = getOtpStore();
  store.set(email.toLowerCase(), {
    code,
    role,
    email,
    phone,
    name,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });

  const port = Number(process.env.SMTP_PORT || "465");
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || smtpUser,
      to: email,
      subject: `Rentals ${role === "landlord" ? "Landlord" : "Tenants"} — Your Verification Code: ${code}`,
      text: `Hello ${name || "there"},\n\nYour Rentals verification OTP is: ${code}\n\nThis code expires in 10 minutes.\n`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
          <h2 style="color:#0F2942;margin-top:0;">Rentals Verification Code</h2>
          <p>Hello ${name || "there"},</p>
          <p>Use the 6-digit code below to verify your email and sign in to <strong>Rentals ${role === "landlord" ? "Landlord" : "Tenants"}</strong>:</p>
          <div style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#2563EB;background:#f1f5f9;padding:16px;text-align:center;border-radius:12px;margin:20px 0;">
            ${code}
          </div>
          <p style="color:#64748b;font-size:12px;">This code expires in 10 minutes.</p>
        </div>
      `,
    });

    return NextResponse.json({
      sent: true,
      channel: "nodemailer",
      message: `Verification OTP sent to ${email}. Check your inbox!`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Failed to send email: ${err.message}`
            : "Failed to send verification email",
      },
      { status: 500 }
    );
  }
}
