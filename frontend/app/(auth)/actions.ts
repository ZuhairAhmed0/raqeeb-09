"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { api, toActionResult } from "@/lib/api";
import { ActionResult, LoginSchema, PatientRegisterSchema } from "@/lib/forms";
import { AuthResponse } from "@/lib/schemas";
import { clearSession, setSession } from "@/lib/session";

async function startSession(url: string, data: unknown): Promise<ActionResult> {
  let auth: AuthResponse;
  try {
    auth = await api(AuthResponse, { method: "POST", url, data });
  } catch (error) {
    return toActionResult(error);
  }
  await setSession(auth.token, auth.role);
  redirect(`/${auth.role}`);
}

export async function login(input: unknown): Promise<ActionResult> {
  const parsed = LoginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  return startSession("auth/login/", parsed.data);
}

export async function registerPatient(input: unknown): Promise<ActionResult> {
  const parsed = PatientRegisterSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  return startSession("auth/register/patient/", parsed.data);
}

export async function logout() {
  await clearSession();
  redirect("/login");
}
