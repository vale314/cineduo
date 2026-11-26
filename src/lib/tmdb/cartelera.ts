import "server-only";

type Preferencias = {
  country_code: "MX" | "US";
  provider_ids: number[];
};

type PeliculaTMDB = {
  id: number;
  title: string;
  poster_path: string | null;
  genre_ids: number[];
};

type PlataformaTMDB = {
  provider_id: number;
  provider_name: string;
};

type DisponibilidadTMDB = {
  results: Partial<
    Record<
      Preferencias["country_code"],
      {
        flatrate?: PlataformaTMDB[];
      }
    >
  >;
};

async function consultarTMDB<T>(ruta: string) {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) throw new Error("Falta TMDB_READ_ACCESS_TOKEN en .env.local");

  const respuesta = await fetch(`https://api.themoviedb.org/3${ruta}`, {
    headers: { Authorization: `Bearer ${token}` },
    next: { revalidate: 3600 },
  });

  if (!respuesta.ok) {
    throw new Error(`TMDB ${ruta}: HTTP ${respuesta.status}`);
  }

  return (await respuesta.json()) as T;
}

export async function obtenerPeliculasCompartidas(
  anfitrion: Preferencias,
  invitado: Preferencias,
  pagina = 1,
) {
  if (!anfitrion.provider_ids.length || !invitado.provider_ids.length) {
    return { peliculas: [], hayMas: false };
  }

  const filtros = new URLSearchParams({
    language: "es-MX",
    watch_region: anfitrion.country_code,
    with_watch_providers: anfitrion.provider_ids.join("|"),
    with_watch_monetization_types: "flatrate",
    sort_by: "popularity.desc",
    page: String(pagina),
  });

  const { results, total_pages } = await consultarTMDB<{
    results: PeliculaTMDB[];
    total_pages: number;
  }>(`/discover/movie?${filtros}`);

  const idsAnfitrion = new Set(anfitrion.provider_ids);
  const idsInvitado = new Set(invitado.provider_ids);

  const coincidencias = await Promise.all(
    results.map(async (pelicula) => {
      const { results: porPais } = await consultarTMDB<DisponibilidadTMDB>(
        `/movie/${pelicula.id}/watch/providers`,
      );

      const plataformasAnfitrion = (
        porPais[anfitrion.country_code]?.flatrate ?? []
      ).filter((servicio) => idsAnfitrion.has(servicio.provider_id));

      const plataformasInvitado = (
        porPais[invitado.country_code]?.flatrate ?? []
      ).filter((servicio) => idsInvitado.has(servicio.provider_id));

      if (!plataformasAnfitrion.length || !plataformasInvitado.length) {
        return null;
      }

      return {
        id: pelicula.id,
        titulo: pelicula.title,
        poster: pelicula.poster_path,
        generos: pelicula.genre_ids,
        plataformasAnfitrion,
        plataformasInvitado,
      };
    }),
  );

  return {
    peliculas: coincidencias.filter((pelicula) => pelicula !== null),
    hayMas: pagina < Math.min(total_pages, 500),
  };
}
