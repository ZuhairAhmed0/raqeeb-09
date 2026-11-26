import "server-only";
import axios, { AxiosRequestConfig, isAxiosError } from "axios";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "./forms";
import { getToken } from "./session";

let rawBaseUrl = process.env.API_URL || "http://localhost:8000/api";
if (!rawBaseUrl.startsWith("http://") && !rawBaseUrl.startsWith("https://")) {
  rawBaseUrl = `https://${rawBaseUrl}`;
}
const normalizedBaseUrl =
  rawBaseUrl.endsWith("/api") || rawBaseUrl.endsWith("/api/")
    ? rawBaseUrl.replace(/\/+$/, "")
    : `${rawBaseUrl.replace(/\/+$/, "")}/api`;

export const backend = axios.create({ baseURL: normalizedBaseUrl });

backend.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) config.headers.Authorization = `Token ${token}`;
  return config;
});

export async function api<T extends z.ZodType>(
  schema: T,
  config: AxiosRequestConfig,
): Promise<z.infer<T>> {
  try {
    const response = await backend.request(config);
    return schema.parse(response.data);
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 401) redirect("/logout");
    throw error;
  }
}

export function toActionResult(error: unknown): ActionResult {
  if (isAxiosError(error) && error.response && [400, 403, 404].includes(error.response.status)) {
    const { detail, non_field_errors, ...fieldErrors } = error.response.data;
    return { ok: false, fieldErrors, message: detail ?? non_field_errors?.[0] };
  }
  throw error;
}
