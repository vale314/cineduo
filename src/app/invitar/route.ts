import { NextRequest, NextResponse } from "next/server";

export function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("c")?.toUpperCase() ?? "";
  if (!/^[0-9A-F]{12}$/.test(code)) {
    return NextResponse.redirect(new URL("/salas?error=codigo", request.url));
  }
  const response = NextResponse.redirect(new URL("/salas", request.url));
  response.cookies.set("cine_invite", code, {
    httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:",
    path: "/", maxAge: 3600,
  });
  return response;
}
