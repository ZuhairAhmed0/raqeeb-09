"use server";

import { z } from "zod";
import { api, toActionResult } from "@/lib/api";
import { toKhartoumDateTime } from "@/lib/format";
import {
  ActionResult,
  CheckSchema,
  DoctorProfileSchema,
  PrescriptionSchema,
  RequestAccessSchema,
  ResultSchema,
  StopPrescriptionSchema,
  UploadDocumentSchema,
} from "@/lib/forms";
import {
  AccessRequestReply,
  CheckResult,
  Document,
  MeProfile,
  Notification,
  Prescription,
  ScheduledCheck,
} from "@/lib/schemas";

const Id = z.int().positive();

export async function updateProfile(input: unknown): Promise<ActionResult> {
  const parsed = DoctorProfileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  try {
    await api(MeProfile, { method: "PATCH", url: "me/profile/", data: parsed.data });
    return { ok: true, message: "تم حفظ التغييرات" };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function readNotification(id: number): Promise<ActionResult> {
  try {
    await api(Notification, { method: "POST", url: `notifications/${id}/read/` });
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function requestAccess(input: unknown): Promise<ActionResult> {
  const parsed = RequestAccessSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  try {
    const reply = await api(AccessRequestReply, { method: "POST", url: "doctor/access-requests/", data: parsed.data });
    return { ok: true, message: reply.detail };
  } catch (error) {
    return toActionResult(error);
  }
}


export async function createPrescription(patientId: number, input: unknown): Promise<ActionResult> {
  const parsed = PrescriptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const data = { ...parsed.data, times_of_day: parsed.data.times_of_day.map((item) => item.time) };
  try {
    await api(Prescription, { method: "POST", url: `doctor/patients/${Id.parse(patientId)}/prescriptions/`, data });
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function stopPrescription(prescriptionId: number, input: unknown): Promise<ActionResult> {
  const parsed = StopPrescriptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  try {
    await api(Prescription, {
      method: "POST",
      url: `doctor/prescriptions/${Id.parse(prescriptionId)}/stop/`,
      data: parsed.data,
    });
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function addResult(patientId: number, input: unknown): Promise<ActionResult> {
  const parsed = ResultSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const data = { ...parsed.data, measured_at: toKhartoumDateTime(parsed.data.measured_at) };
  try {
    await api(CheckResult, { method: "POST", url: `doctor/patients/${Id.parse(patientId)}/results/`, data });
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function scheduleCheck(patientId: number, input: unknown): Promise<ActionResult> {
  const parsed = CheckSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const { check_type, due_date, repeat, repeat_every_days } = parsed.data;
  const data = { check_type, due_date, repeat_every_days: repeat === "repeat" ? repeat_every_days : null };
  try {
    await api(ScheduledCheck, { method: "POST", url: `doctor/patients/${Id.parse(patientId)}/checks/`, data });
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function uploadPatientDocument(patientId: number, formData: FormData): Promise<ActionResult> {
  const parsed = UploadDocumentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const { file, title, document_type, document_date, linked_result } = parsed.data;
  const body = new FormData();
  body.append("file", file);
  body.append("title", title);
  body.append("document_type", document_type);
  if (document_date) body.append("document_date", document_date);
  if (linked_result !== null) body.append("linked_result", String(linked_result));
  try {
    await api(Document, { method: "POST", url: `doctor/patients/${Id.parse(patientId)}/documents/`, data: body });
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}
