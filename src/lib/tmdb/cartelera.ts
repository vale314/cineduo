import "server-only";
import {
  normalizarOrden,
  ORDEN_PREDETERMINADO,
  type OrdenCartelera,
} from "./orden-cartelera";

export type TipoCatalogo = "movie" | "tv";

type Preferencias = {
  country_code: "MX" | "US";
  provider_ids: number[];
};

type TituloTMDB = {
  id: number;
  title?: string;
  name?: string;
  poster_path: string | null;
  genre_ids: number[];
};

type PlataformaTMDB = {
  provider_id: number;
  provider_name: string;
};

type DisponibilidadTMDB = {
  results: Partial<
    Record<Preferencias["country_code"], { flatrate?: PlataformaTMDB[] }>
  >;
};

async function consultarTMDB<T>(ruta: string): Promise<T> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) throw new Error("Falta TMDB_READ_ACCESS_TOKEN en .env.local");
  const respuesta = await fetch(`https://api.themoviedb.org/3${ruta}`, {
    headers: { Authorization: `Bearer ${token}` },
    next: { revalidate: 3600 },
  });
  if (!respuesta.ok) throw new Error(`TMDB ${ruta}: HTTP ${respuesta.status}`);
  return (await respuesta.json()) as T;
}

export async function obtenerGeneros(tipo: TipoCatalogo) {
  const { genres } = await consultarTMDB<{
    genres: { id: number; name: string }[];
  }>(`/genre/${tipo}/list?language=es-MX`);
  return genres;
}

export async function obtenerTitulosCompartidos(
  anfitrion: Preferencias,
  invitado: Preferencias,
  tipo: TipoCatalogo,
  pagina = 1,
  generoId?: number,
  busqueda = "",
  orden: OrdenCartelera = ORDEN_PREDETERMINADO,
) {
  if (!anfitrion.provider_ids.length || !invitado.provider_ids.length) {
    return { titulos: [], hayMas: false };
  }
  const filtros = new URLSearchParams({
    language: "es-MX",
    page: String(pagina),
  });
  const ruta = busqueda ? `/search/${tipo}` : `/discover/${tipo}`;
  if (busqueda) {
    filtros.set("query", busqueda);
    filtros.set("include_adult", "false");
  } else {
    filtros.set("watch_region", anfitrion.country_code);
    filtros.set("with_watch_providers", anfitrion.provider_ids.join("|"));
    filtros.set("with_watch_monetization_types", "flatrate");
    const ordenValidado = normalizarOrden(orden);
    const fechaEstreno =
      tipo === "movie" ? "primary_release_date" : "first_air_date";
    const campoTitulo = tipo === "movie" ? "title" : "name";
    const criterio: Record<OrdenCartelera, string> = {
      populares: "popularity.desc",
      estrenos: `${fechaEstreno}.desc`,
      valoradas: "vote_average.desc",
      "titulo-az": `${campoTitulo}.asc`,
      "titulo-za": `${campoTitulo}.desc`,
    };

    // TMDB ordena antes de paginar; conservamos ese orden al filtrar por pareja.
    filtros.set("sort_by", criterio[ordenValidado]);

    if (ordenValidado === "estrenos") {
      // Evita que los títulos anunciados para el futuro encabecen los estrenos.
      filtros.set(`${fechaEstreno}.lte`, new Date().toISOString().slice(0, 10));
    }

    if (ordenValidado === "valoradas") {
      filtros.set("vote_count.gte", "200");
    }
    if (generoId) filtros.set("with_genres", String(generoId));
  }
  const { results, total_pages } = await consultarTMDB<{
    results: TituloTMDB[];
    total_pages: number;
  }>(`${ruta}?${filtros}`);
  const candidatos =
    busqueda && generoId
      ? results.filter((item) => item.genre_ids?.includes(generoId))
      : results;
  const coincidencias = await Promise.all(
    candidatos.map(async (item) => {
      const plataformas = await obtenerPlataformasCompartidas(
        anfitrion,
        invitado,
        tipo,
        item.id,
      );
      if (!plataformas) return null;
      return {
        id: item.id,
        titulo: item.title || item.name || "Sin título",
        poster: item.poster_path,
        generos: item.genre_ids,
        ...plataformas,
      };
    }),
  );
  return {
    titulos: coincidencias.filter((item) => item !== null),
    hayMas: pagina < Math.min(total_pages, 500),
  };
}

async function obtenerPlataformasCompartidas(
  anfitrion: Preferencias,
  invitado: Preferencias,
  tipo: TipoCatalogo,
  id: number,
) {
  const { results: porPais } = await consultarTMDB<DisponibilidadTMDB>(
    `/${tipo}/${id}/watch/providers`,
  );
  function plataformasDe(persona: Preferencias) {
    return (porPais[persona.country_code]?.flatrate ?? []).filter((servicio) =>
      persona.provider_ids.includes(servicio.provider_id),
    );
  }
  const plataformasAnfitrion = plataformasDe(anfitrion);
  const plataformasInvitado = plataformasDe(invitado);
  if (!plataformasAnfitrion.length || !plataformasInvitado.length) return null;
  return { plataformasAnfitrion, plataformasInvitado };
}

type VideoTMDB = { site: string; type: string; key: string; official: boolean };
type FichaTMDB = Pick<TituloTMDB, "title" | "name" | "poster_path"> & {
  overview?: string;
  videos?: { results: VideoTMDB[] };
};

function elegirTrailer(videos: VideoTMDB[]) {
  const trailers = videos.filter(
    (video) => video.site === "YouTube" && video.type === "Trailer",
  );
  return trailers.find((video) => video.official) ?? trailers[0];
}

export async function obtenerFichaCompartida(
  anfitrion: Preferencias,
  invitado: Preferencias,
  tipo: TipoCatalogo,
  id: number,
) {
  const plataformas = await obtenerPlataformasCompartidas(
    anfitrion,
    invitado,
    tipo,
    id,
  );
  if (!plataformas) return null;
  const ruta = `/${tipo}/${id}`;
  const ficha = await consultarTMDB<FichaTMDB>(
    `${ruta}?language=es-MX&append_to_response=videos`,
  );
  let trailer = elegirTrailer(ficha.videos?.results ?? []);
  if (!trailer?.official) {
    const videos = await consultarTMDB<{ results: VideoTMDB[] }>(
      `${ruta}/videos?language=en-US`,
    ).catch(() => null);
    const alternativa = elegirTrailer(videos?.results ?? []);
    if (alternativa?.official || !trailer) trailer = alternativa;
  }
  return {
    titulo: ficha.title || ficha.name || "Sin título",
    poster: ficha.poster_path,
    sinopsis: ficha.overview?.trim() || null,
    trailerUrl: trailer
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}`
      : null,
    ...plataformas,
  };
}

export async function obtenerTituloParaLista(tipo: TipoCatalogo, id: number) {
  const ficha = await consultarTMDB<FichaTMDB>(`/${tipo}/${id}?language=es-MX`);
  return {
    titulo: ficha.title || ficha.name || "Sin título",
    poster: ficha.poster_path,
  };
}
