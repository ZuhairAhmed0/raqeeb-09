import "server-only";
import axios, { AxiosRequestConfig, isAxiosError } from "axios";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "./forms";
import { getToken } from "./session";

let rawBaseUrl = (process.env.API_URL || "http://localhost:8000/api").trim();
if (!rawBaseUrl.includes(".") && !rawBaseUrl.includes("localhost") && !rawBaseUrl.includes(":")) {
  rawBaseUrl = `https://${rawBaseUrl}.onrender.com`;
} else if (!rawBaseUrl.startsWith("http://") && !rawBaseUrl.startsWith("https://")) {
  rawBaseUrl = `https://${rawBaseUrl}`;
}
const normalizedBaseUrl =
  rawBaseUrl.endsWith("/api") || rawBaseUrl.endsWith("/api/")
    ? rawBaseUrl.replace(/\/+$/, "")
    : `${rawBaseUrl.replace(/\/+$/, "")}/api`;

export const backend = axios.create({ baseURL: normalizedBaseUrl, timeout: 25000 });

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
  if (isAxiosError(error)) {
    if (error.response && [400, 403, 404].includes(error.response.status)) {
      const data = error.response.data;
      if (data && typeof data === "object") {
        const { detail, non_field_errors, ...fieldErrors } = data as Record<string, unknown>;
        return {
          ok: false,
          fieldErrors: fieldErrors as Record<string, string[]>,
          message: typeof detail === "string" ? detail : Array.isArray(non_field_errors) ? non_field_errors[0] : undefined,
        };
      }
    }
    if (error.code === "ECONNREFUSED" || error.code === "ENOTFOUND" || error.code === "ETIMEDOUT") {
      return {
        ok: false,
        message: "تعذر الاتصال بالخادم، قد يكون في وضع السكون ويستغرق حوالي دقيقة للاستيقاظ على Render. يرجى المحاولة مرة أخرى.",
      };
    }
    if (error.response?.status && error.response.status >= 500) {
      return {
        ok: false,
        message: "حدث خطأ داخلي في خادم الـ API (500). يرجى المحاولة بعد قليل.",
      };
    }
  }
  return {
    ok: false,
    message: error instanceof Error ? error.message : "حدث خطأ غير متوقع",
  };
}
