import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getCurrentProfile } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@supabase/supabase-js";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Unsupported file type. Allowed: JPG, PNG, WebP, PDF." },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "File too large. Maximum allowed size is 5 MB." },
      { status: 400 }
    );
  }

  const ext = path.extname(file.name) || (file.type === "application/pdf" ? ".pdf" : ".png");
  const safeName = `${profile.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
    const storagePath = `${profile.id}/${safeName}`;
    const { error } = await supabase.storage
      .from("rentflow-docs")
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data: signed } = await supabase.storage
      .from("rentflow-docs")
      .createSignedUrl(storagePath, 60 * 60);

    return NextResponse.json(
      {
        filePath: storagePath,
        url: signed?.signedUrl ?? storagePath,
        size: file.size,
        type: file.type,
      },
      { status: 201 }
    );
  }

  // Local file fallback
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, safeName), buffer);

  return NextResponse.json(
    {
      filePath: `/uploads/${safeName}`,
      url: `/uploads/${safeName}`,
      size: file.size,
      type: file.type,
    },
    { status: 201 }
  );
}
