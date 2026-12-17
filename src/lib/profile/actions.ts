"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "../auth/server";

export interface ProfileUpdateInput {
  fullName: string;
  preferredName: string;
  institutionName: string;
  degree: string;
  department: string;
  academicYear: string;
  semester: string;
  section: string;
  preferredLanguage: "en" | "te";
}

export async function saveProfileDetailsAction(
  input: ProfileUpdateInput,
): Promise<{ ok: boolean; error?: string }> {
  const { client, user } = await requireUser();

  const fullName = String(input.fullName ?? "").trim().slice(0, 100);
  const preferredName = String(input.preferredName ?? "").trim().slice(0, 60);
  if (!fullName) {
    return { ok: false, error: "Full name is required." };
  }

  const { error: profileErr } = await client
    .from("profiles")
    .update({ full_name: fullName })
    .eq("id", user.id);

  if (profileErr) {
    return { ok: false, error: "Could not update profile name." };
  }

  const { error: studentErr } = await client.from("student_profiles").upsert(
    {
      user_id: user.id,
      preferred_name: preferredName || fullName.split(/\s+/)[0],
      institution_name: String(input.institutionName ?? "").trim().slice(0, 140),
      degree: String(input.degree ?? "").trim().slice(0, 100),
      department: String(input.department ?? "").trim().slice(0, 100),
      academic_year: String(input.academicYear ?? "").trim().slice(0, 40),
      semester: String(input.semester ?? "").trim().slice(0, 40),
      section: String(input.section ?? "").trim().slice(0, 40),
      preferred_language: input.preferredLanguage === "te" ? "te" : "en",
    },
    { onConflict: "user_id" },
  );

  if (studentErr) {
    return { ok: false, error: "Could not save academic profile details." };
  }

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/timetable");
  return { ok: true };
}

export async function syncTimezoneAction(
  timezone: string,
): Promise<{ ok: boolean }> {
  const tz = String(timezone ?? "").trim().slice(0, 80);
  if (!tz) return { ok: false };

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
  } catch {
    return { ok: false };
  }

  const { client, user } = await requireUser();
  const { error } = await client
    .from("student_profiles")
    .upsert({ user_id: user.id, timezone: tz }, { onConflict: "user_id" });

  if (error) return { ok: false };
  return { ok: true };
}
