import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const origen = new URL(request.url);
  const host = request.headers.get("host");

  if (host) {
    origen.host = host;
  }

  const destino = new URL("/perfil", origen);
  const fallo = new URL("/login?error=auth", origen);

  const code = request.nextUrl.searchParams.get("code");

  if (!code) {
    console.error(
      "Callback sin código:",
      request.nextUrl.searchParams.get("error"),
      request.nextUrl.searchParams.get("error_description"),
    );

    return NextResponse.redirect(fallo);
  }

  const response = NextResponse.redirect(destino);

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookies) {
          for (const { name, value, options } of cookies) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("Error al completar el acceso con Google:", {
      code: error.code,
      message: error.message,
      status: error.status,
    });

    response.headers.set("Location", fallo.toString());
  }

  return response;
}
