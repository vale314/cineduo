export const IDIOMAS = ["es", "en"] as const;
export type Idioma = (typeof IDIOMAS)[number];

export const IDIOMA_PREDETERMINADO: Idioma = "es";
export const COOKIE_IDIOMA = "cineduo-language";
export const DURACION_COOKIE_IDIOMA = 60 * 60 * 24 * 365;

export function esIdioma(valor: unknown): valor is Idioma {
  return valor === "es" || valor === "en";
}

export function normalizarIdioma(valor: unknown): Idioma {
  return esIdioma(valor) ? valor : IDIOMA_PREDETERMINADO;
}

// Se usará al conectar el catálogo y las fichas en el siguiente paso.
export const IDIOMA_TMDB: Record<Idioma, string> = {
  es: "es-MX",
  en: "en-US",
};

// Solo lee una preferencia pública validada; nunca lee cookies de sesión.
// Permite mantener estático el <html> con cacheComponents: true.
export const SCRIPT_IDIOMA_DOCUMENTO = `
(function () {
  try {
    var prefijo = ${JSON.stringify(COOKIE_IDIOMA + "=")};
    var partes = document.cookie.split(";");
    for (var i = 0; i < partes.length; i++) {
      var parte = partes[i].trim();
      if (parte.indexOf(prefijo) === 0) {
        var idioma = decodeURIComponent(parte.slice(prefijo.length));
        if (idioma === "es" || idioma === "en") {
          document.documentElement.lang = idioma;
        }
        break;
      }
    }
  } catch (_) {}
})();`;
