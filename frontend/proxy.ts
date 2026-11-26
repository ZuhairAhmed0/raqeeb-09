import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("token")?.value;
  const home = request.cookies.get("role")?.value === "doctor" ? "/doctor" : "/patient";
  const inArea = pathname.startsWith("/patient") || pathname.startsWith("/doctor");

  if (!token && inArea) return NextResponse.redirect(new URL("/login", request.url));
  if (token && !pathname.startsWith(home)) return NextResponse.redirect(new URL(home, request.url));
}

export const config = {
  matcher: ["/", "/login", "/register/:path*", "/patient/:path*", "/doctor/:path*"],
};
