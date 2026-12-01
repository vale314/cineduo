"use client";

import { useEffect } from "react";
import {
  COOKIE_IDIOMA,
  DURACION_COOKIE_IDIOMA,
  type Idioma,
} from "@/lib/i18n/config";

export default function IdiomaDocumento({ idioma }: { idioma: Idioma }) {
  useEffect(() => {
    document.documentElement.lang = idioma;

    // Sincroniza este navegador con el idioma del perfil al iniciar sesión
    // desde otro dispositivo. No modifica la base de datos.
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${COOKIE_IDIOMA}=${idioma}; Path=/; Max-Age=${DURACION_COOKIE_IDIOMA}; SameSite=Lax${secure}`;
  }, [idioma]);

  return null;
}
