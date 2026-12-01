import { cache } from "react";
import { cookies } from "next/headers";
import { getSupabase } from "@/lib/supabase/server";
import { COOKIE_IDIOMA, esIdioma, normalizarIdioma } from "./config";

// React cache solo deduplica dentro de la misma petición.
// No usar "use cache" ni una caché global para preferencias de usuarios.
export const obtenerContextoIdioma = cache(async () => {
  const supabase = await getSupabase();
  const cookieStore = await cookies();
  const idiomaNavegador = normalizarIdioma(
    cookieStore.get(COOKIE_IDIOMA)?.value,
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      supabase,
      user: null,
      perfil: null,
      errorPerfil: null,
      idioma: idiomaNavegador,
    };
  }

  const { data: perfil, error: errorPerfil } = await supabase
    .from("profiles")
    .select("display_name, country_code, preferred_language")
    .eq("id", user.id)
    .maybeSingle();

  if (errorPerfil) {
    console.error("No se pudo leer el idioma del perfil:", errorPerfil.code);
  }

  return {
    supabase,
    user,
    perfil,
    errorPerfil,
    // El perfil es la fuente principal; la cookie sirve antes de tener perfil.
    idioma: esIdioma(perfil?.preferred_language)
      ? perfil.preferred_language
      : idiomaNavegador,
  };
});

// Llamar desde un Server Component dentro de Suspense o una Server Action.
export async function obtenerIdioma() {
  const { idioma } = await obtenerContextoIdioma();
  return idioma;
}
