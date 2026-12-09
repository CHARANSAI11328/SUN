"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "../auth/server";
import {
  completeOnboarding,
  saveStep1,
  saveStep2,
  saveStep3,
  saveStep4,
  saveStep5,
  saveStep6,
  saveStep7,
} from "./repository";
import type { StepActionResult } from "./types";

export async function saveOnboardingStepAction(
  step: number,
  payload: unknown,
): Promise<StepActionResult> {
  const { client, user } = await requireUser();
  try {
    let result: {
      ok: boolean;
      error?: string;
      fieldErrors?: Record<string, string>;
      nextStep?: number;
    };

    switch (step) {
      case 1:
        result = await saveStep1(
          client,
          user.id,
          (payload ?? {}) as {
            fullName: unknown;
            preferredName: unknown;
            preferredLanguage: unknown;
          },
        );
        break;
      case 2:
        result = await saveStep2(
          client,
          user.id,
          (payload ?? {}) as {
            institutionName: unknown;
            degree: unknown;
            department: unknown;
            academicYear: unknown;
            semester: unknown;
            section: unknown;
          },
        );
        break;
      case 3:
        result = await saveStep3(client, user.id, payload);
        break;
      case 4:
        result = await saveStep4(client, user.id, payload);
        break;
      case 5:
        result = await saveStep5(client, user.id, payload);
        break;
      case 6:
        result = await saveStep6(client, user.id, payload);
        break;
      case 7:
        result = await saveStep7(client, user.id, payload);
        break;
      default:
        return { ok: false, error: "Invalid onboarding step." };
    }

    if (!result.ok) {
      return {
        ok: false,
        error: result.error,
        fieldErrors: result.fieldErrors,
      };
    }

    revalidatePath("/onboarding");
    revalidatePath("/auth/complete");
    return {
      ok: true,
      nextStep: result.nextStep,
      savedAt: new Date().toISOString(),
    };
  } catch {
    return {
      ok: false,
      error: "A connection issue prevented saving your details. Please try again.",
    };
  }
}

export async function completeOnboardingAction(): Promise<StepActionResult> {
  const { client, user } = await requireUser();
  try {
    const result = await completeOnboarding(client, user);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    revalidatePath("/onboarding");
    revalidatePath("/auth/complete");
    return { ok: true, completed: true, savedAt: new Date().toISOString() };
  } catch {
    return {
      ok: false,
      error:
        "Could not finalize onboarding right now. Your saved answers remain preserved.",
    };
  }
}
