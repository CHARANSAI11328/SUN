"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "../auth/server";

export type AssignmentStatus = "pending" | "in_progress" | "completed";

export interface FocusTaskRow {
  id: string;
  title: string;
  description: string;
  subject_name: string;
  due_date: string | null;
  status: AssignmentStatus;
  completed: boolean;
  completed_at: string | null;
  is_travel_task: boolean;
  created_at: string;
}

const SELECT_TASK_COLS =
  "id, title, description, subject_name, due_date, status, completed, completed_at, is_travel_task, created_at";

export async function createFocusTaskAction(
  title: string,
  isTravelTask = false,
  extras?: {
    description?: string;
    subjectName?: string;
    dueDate?: string | null;
    status?: AssignmentStatus;
  },
): Promise<{ ok: boolean; task?: FocusTaskRow; error?: string }> {
  const { client, user } = await requireUser();
  const clean = String(title ?? "").trim().slice(0, 140);
  if (!clean) {
    return { ok: false, error: "Enter a title before adding." };
  }

  const description = String(extras?.description ?? "").trim().slice(0, 300);
  const subjectName = String(extras?.subjectName ?? "").trim().slice(0, 80);
  const rawDate = extras?.dueDate ? String(extras.dueDate).trim() : "";
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
  const status: AssignmentStatus =
    extras?.status === "in_progress" || extras?.status === "completed"
      ? extras.status
      : "pending";
  const completed = status === "completed";

  const { data, error } = await client
    .from("daily_focus_tasks")
    .insert({
      user_id: user.id,
      title: clean,
      description,
      subject_name: subjectName,
      due_date: dueDate,
      status,
      completed,
      completed_at: completed ? new Date().toISOString() : null,
      is_travel_task: Boolean(isTravelTask),
    })
    .select(SELECT_TASK_COLS)
    .single();

  if (error || !data) {
    return { ok: false, error: "Could not save assignment right now." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  return { ok: true, task: data as FocusTaskRow };
}

export async function toggleFocusTaskAction(
  taskId: string,
  completed: boolean,
  status?: AssignmentStatus,
): Promise<{ ok: boolean; error?: string }> {
  const { client, user } = await requireUser();
  if (!taskId) return { ok: false, error: "Invalid task." };

  const nextCompleted = Boolean(completed);
  const nextStatus: AssignmentStatus =
    status ?? (nextCompleted ? "completed" : "pending");

  const { error } = await client
    .from("daily_focus_tasks")
    .update({
      completed: nextCompleted,
      status: nextStatus,
      completed_at: nextCompleted ? new Date().toISOString() : null,
    })
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not update task." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  return { ok: true };
}

export async function deleteFocusTaskAction(
  taskId: string,
): Promise<{ ok: boolean; error?: string }> {
  const { client, user } = await requireUser();
  if (!taskId) return { ok: false, error: "Invalid task." };

  const { error } = await client
    .from("daily_focus_tasks")
    .delete()
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not delete task." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  return { ok: true };
}
