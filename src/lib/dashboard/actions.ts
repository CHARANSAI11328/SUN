"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "../auth/server";

export interface FocusTaskRow {
  id: string;
  title: string;
  completed: boolean;
  is_travel_task: boolean;
  created_at: string;
}

export async function addFocusTaskAction(
  title: string,
  isTravelTask = false,
): Promise<{ ok: boolean; error?: string }> {
  const { client, user } = await requireUser();
  const cleaned = title.trim();
  if (!cleaned || cleaned.length > 160) {
    return { ok: false, error: "Enter a task using 1–160 characters." };
  }

  const { error } = await client.from("daily_focus_tasks").insert({
    user_id: user.id,
    title: cleaned,
    completed: false,
    is_travel_task: Boolean(isTravelTask),
  });

  if (error) {
    return { ok: false, error: "Could not add task. Please try again." };
  }

  revalidatePath("/dashboard");
  return { ok: true };
}

export async function toggleFocusTaskAction(
  taskId: string,
  completed: boolean,
): Promise<{ ok: boolean; error?: string }> {
  const { client, user } = await requireUser();
  const { error } = await client
    .from("daily_focus_tasks")
    .update({ completed })
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not update task." };
  }

  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteFocusTaskAction(
  taskId: string,
): Promise<{ ok: boolean; error?: string }> {
  const { client, user } = await requireUser();
  const { error } = await client
    .from("daily_focus_tasks")
    .delete()
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not delete task." };
  }

  revalidatePath("/dashboard");
  return { ok: true };
}

export async function updateProfileSettingsAction(input: {
  fullName: string;
  preferredName: string;
  institutionName: string;
  degree: string;
  department: string;
  academicYear: string;
  semester: string;
  preferredLanguage: "en" | "te";
}): Promise<{ ok: boolean; error?: string }> {
  const { client, user } = await requireUser();
  const fullName = input.fullName.trim().slice(0, 100);
  const preferredName = input.preferredName.trim().slice(0, 80);
  if (!fullName) {
    return { ok: false, error: "Enter your full name." };
  }

  const { error: profErr } = await client
    .from("profiles")
    .update({ full_name: fullName })
    .eq("id", user.id);
  if (profErr) {
    return { ok: false, error: "Could not update your profile name." };
  }

  const { error: stuErr } = await client.from("student_profiles").upsert(
    {
      user_id: user.id,
      preferred_name: preferredName || fullName.split(" ")[0] || fullName,
      preferred_language: input.preferredLanguage === "te" ? "te" : "en",
      institution_name: input.institutionName.trim().slice(0, 160),
      degree: input.degree.trim().slice(0, 100),
      department: input.department.trim().slice(0, 120),
      academic_year: input.academicYear.trim().slice(0, 40),
      semester: input.semester.trim().slice(0, 40),
    },
    { onConflict: "user_id" },
  );

  if (stuErr) {
    return { ok: false, error: "Could not save your student profile." };
  }

  revalidatePath("/dashboard");
  return { ok: true };
}
