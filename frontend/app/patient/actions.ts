"use server";

import { z } from "zod";
import { api, toActionResult } from "@/lib/api";
import { ActionResult, PatientProfileSchema, UploadDocumentSchema } from "@/lib/forms";
import { AccessRequest, CheckDoneResponse, Document, Dose, MeProfile, Notification } from "@/lib/schemas";

const Id = z.number().int().positive();

async function post(schema: z.ZodType, url: string, data?: unknown): Promise<ActionResult> {
  try {
    await api(schema, { method: "POST", url, data });
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function markDose(doseId: number, status: "taken" | "missed") {
  const parsed = z.enum(["taken", "missed"]).parse(status);
  return post(Dose, `patient/doses/${Id.parse(doseId)}/mark/`, { status: parsed });
}

export async function markCheckDone(checkId: number) {
  return post(CheckDoneResponse, `patient/checks/${Id.parse(checkId)}/done/`, {});
}

export async function decideAccess(requestId: number, decision: "approve" | "reject" | "revoke") {
  const parsed = z.enum(["approve", "reject", "revoke"]).parse(decision);
  return post(AccessRequest, `patient/access/${Id.parse(requestId)}/${parsed}/`);
}

export async function readNotification(notificationId: number) {
  return post(Notification, `notifications/${Id.parse(notificationId)}/read/`);
}

export async function uploadDocument(formData: FormData): Promise<ActionResult> {
  const parsed = UploadDocumentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const { file, title, document_type, document_date } = parsed.data;
  const body = new FormData();
  body.append("file", file);
  body.append("title", title);
  body.append("document_type", document_type);
  if (document_date) body.append("document_date", document_date);
  return post(Document, "patient/documents/", body);
}

export async function updateProfile(input: unknown): Promise<ActionResult> {
  const parsed = PatientProfileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  try {
    await api(MeProfile, { method: "PATCH", url: "me/profile/", data: parsed.data });
    return { ok: true, message: "تم حفظ التعديلات" };
  } catch (error) {
    return toActionResult(error);
  }
}
