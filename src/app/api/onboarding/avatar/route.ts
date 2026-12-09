import { NextResponse } from "next/server";
import { authConfig } from "../../../../lib/auth/config";
import { authClient } from "../../../../lib/auth/server";
import {
  AVATAR_MAX_BYTES,
  detectAvatarImageExt,
} from "../../../../lib/onboarding/validation";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

async function authenticatedUser() {
  if (!authConfig()) return null;
  const client = await authClient(false);
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user || !user.email_confirmed_at) return null;
  return { client, user };
}

export async function GET() {
  const auth = await authenticatedUser();
  if (!auth) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { client, user } = auth;
  const { data: student } = await client
    .from("student_profiles")
    .select("avatar_storage_path")
    .eq("user_id", user.id)
    .maybeSingle();

  const path = student?.avatar_storage_path;
  if (!path) {
    return NextResponse.json(
      { error: "No uploaded profile photo" },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const { data: blob, error } = await client.storage
    .from("avatars")
    .download(path);

  if (error || !blob) {
    return NextResponse.json(
      { error: "Profile photo unavailable" },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const buffer = await blob.arrayBuffer();
  const contentType = path.endsWith(".png")
    ? "image/png"
    : path.endsWith(".webp")
      ? "image/webp"
      : "image/jpeg";

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      ...NO_STORE_HEADERS,
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request) {
  const auth = await authenticatedUser();
  if (!auth) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { client, user } = auth;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid image upload payload." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Select a JPEG, PNG, or WebP image." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (file.size <= 0 || file.size > AVATAR_MAX_BYTES) {
    return NextResponse.json(
      { error: "Profile photo must be 5 MB or smaller." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectAvatarImageExt(bytes);
  if (!detected) {
    return NextResponse.json(
      { error: "Only valid JPEG, PNG, or WebP images are supported." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const newPath = `${user.id}/${crypto.randomUUID()}.${detected.ext}`;
  const { error: uploadErr } = await client.storage
    .from("avatars")
    .upload(newPath, bytes, {
      contentType: detected.mime,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: "Could not upload profile photo right now." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const { data: existingStudent } = await client
    .from("student_profiles")
    .select("avatar_storage_path, preferred_name")
    .eq("user_id", user.id)
    .maybeSingle();

  const { error: saveErr } = await client.from("student_profiles").upsert(
    {
      user_id: user.id,
      preferred_name: existingStudent?.preferred_name ?? "",
      avatar_storage_path: newPath,
    },
    { onConflict: "user_id" },
  );

  if (saveErr) {
    await client.storage.from("avatars").remove([newPath]);
    return NextResponse.json(
      { error: "Could not link uploaded photo to your profile." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  if (existingStudent?.avatar_storage_path) {
    await client.storage
      .from("avatars")
      .remove([existingStudent.avatar_storage_path]);
  }

  return NextResponse.json(
    { ok: true, avatarStoragePath: newPath, updatedAt: Date.now() },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function DELETE() {
  const auth = await authenticatedUser();
  if (!auth) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { client, user } = auth;
  const { data: student } = await client
    .from("student_profiles")
    .select("avatar_storage_path")
    .eq("user_id", user.id)
    .maybeSingle();

  if (student?.avatar_storage_path) {
    await client.storage.from("avatars").remove([student.avatar_storage_path]);
    await client
      .from("student_profiles")
      .update({ avatar_storage_path: null })
      .eq("user_id", user.id);
  }

  await client
    .from("profiles")
    .update({ avatar_url: null })
    .eq("id", user.id);

  return NextResponse.json(
    { ok: true },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
