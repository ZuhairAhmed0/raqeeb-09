"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { api, toActionResult } from "@/lib/api";
import { ActionResult, DoctorRegisterSchema } from "@/lib/forms";
import { AuthResponse } from "@/lib/schemas";
import { setSession } from "@/lib/session";

export async function registerDoctor(input: unknown): Promise<ActionResult> {
  const parsed = DoctorRegisterSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  let auth: AuthResponse;
  try {
    auth = await api(AuthResponse, { method: "POST", url: "auth/register/doctor/", data: parsed.data });
  } catch (error) {
    return toActionResult(error);
  }
  await setSession(auth.token, auth.role);
  redirect("/doctor");
}
