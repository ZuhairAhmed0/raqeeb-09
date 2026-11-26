import "server-only";
import { cookies } from "next/headers";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
} as const;

export async function getToken() {
  const cookieStore = await cookies();
  return cookieStore.get("token")?.value;
}

export async function setSession(token: string, role: "patient" | "doctor") {
  const cookieStore = await cookies();
  cookieStore.set("token", token, cookieOptions);
  cookieStore.set("role", role, cookieOptions);
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete("token");
  cookieStore.delete("role");
}
