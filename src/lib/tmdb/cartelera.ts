import "server-only";
import { cache } from "react";
import { IDIOMA_TMDB, type Idioma } from "@/lib/i18n/config";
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
  release_date?: string;
  first_air_date?: string;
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

export async function obtenerGeneros(tipo: TipoCatalogo, idioma: Idioma = "es") {
  const { genres } = await consultarTMDB<{
    genres: { id: number; name: string }[];
  }>(`/genre/${tipo}/list?language=${IDIOMA_TMDB[idioma]}`);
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
  idioma: Idioma = "es",
) {
  if (!anfitrion.provider_ids.length || !invitado.provider_ids.length) {
    return { titulos: [], hayMas: false };
  }
  const filtros = new URLSearchParams({
    language: IDIOMA_TMDB[idioma],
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
      // Solo enriquecemos los títulos disponibles para ambos. La URL contiene
      // el idioma y mantiene la caché de TMDB separada para español e inglés.
      const localizada = await obtenerFichaLocalizada(tipo, item.id, idioma)
        .catch((error: unknown) => {
          console.error("No se pudo localizar el título:", item.id, error);
          return null;
        });
      return {
        id: item.id,
        titulo: localizada?.titulo || item.title || item.name || sinTitulo(idioma),
        poster: localizada?.poster ?? item.poster_path,
        fechaEstreno: localizada?.fechaEstreno ||
          (tipo === "movie" ? item.release_date : item.first_air_date) || null,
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
type TraduccionTMDB = {
  iso_639_1: string;
  iso_3166_1: string;
  data: { title?: string; name?: string; overview?: string };
};
type PosterTMDB = {
  file_path: string;
  iso_639_1: string | null;
  vote_average: number;
  vote_count: number;
};
type FichaTMDB = Pick<TituloTMDB,
  "title" | "name" | "poster_path" | "release_date" | "first_air_date"
> & {
  original_language?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  videos?: { results: VideoTMDB[] };
  translations?: { translations: TraduccionTMDB[] };
  images?: { posters: PosterTMDB[] };
  created_by?: { id: number; name: string }[];
};

export type PersonaReparto = {
  id: number;
  nombre: string;
  personaje: string;
  foto: string | null;
};

type CreditosTMDB = {
  cast?: {
    id: number;
    name: string;
    character?: string;
    roles?: { character: string }[];
    profile_path?: string | null;
    order?: number;
  }[];
  crew?: { id: number; name: string; job: string }[];
};

// Se consulta solo desde la sección de reparto de la ficha. La cuadrícula del
// catálogo y el guardado de Favoritos no necesitan descargar estos créditos.
export const obtenerCreditosTitulo = cache(async (
  tipo: TipoCatalogo,
  id: number,
  idioma: Idioma = "es",
) => {
  const recurso = tipo === "movie" ? "credits" : "aggregate_credits";
  const creditos = await consultarTMDB<CreditosTMDB>(
    `/${tipo}/${id}/${recurso}?language=${IDIOMA_TMDB[idioma]}`,
  );
  const personas = new Map<number, PersonaReparto>();
  const ordenado = [...(creditos.cast ?? [])].sort(
    (a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER),
  );
  for (const actor of ordenado) {
    const nombre = actor.name?.trim();
    if (!nombre || !Number.isSafeInteger(actor.id) || actor.id < 1) continue;
    const personajes = tipo === "tv"
      ? (actor.roles ?? []).map((rol) => rol.character?.trim()).filter(Boolean)
      : [actor.character?.trim()].filter(Boolean);
    const anterior = personas.get(actor.id);
    const personaje = [...new Set([
      ...(anterior?.personaje ? anterior.personaje.split(" / ") : []),
      ...personajes,
    ])].join(" / ");
    personas.set(actor.id, {
      id: actor.id,
      nombre,
      personaje,
      foto: anterior?.foto || actor.profile_path || null,
    });
  }
  const directores = new Map<number, { id: number; nombre: string }>();
  if (tipo === "movie") {
    for (const persona of creditos.crew ?? []) {
      const nombre = persona.name?.trim();
      if (persona.job === "Director" && nombre &&
          Number.isSafeInteger(persona.id) && persona.id > 0) {
        directores.set(persona.id, { id: persona.id, nombre });
      }
    }
  }
  return {
    reparto: [...personas.values()].slice(0, 12),
    directores: [...directores.values()],
  };
});

function sinTitulo(idioma: Idioma) {
  return idioma === "en" ? "Untitled" : "Sin título";
}

function textoLocalizado(
  ficha: FichaTMDB,
  idioma: Idioma,
  campo: "titulo" | "sinopsis",
) {
  const idiomas = idioma === "es" ? ["es", "en"] : ["en"];
  const traducciones = ficha.translations?.translations ?? [];
  for (const lengua of idiomas) {
    const region = lengua === "es" ? "MX" : "US";
    const disponibles = traducciones
      .filter((fila) => fila.iso_639_1 === lengua)
      .sort((a, b) =>
        Number(b.iso_3166_1 === region) - Number(a.iso_3166_1 === region),
      );
    for (const fila of disponibles) {
      const valor = campo === "titulo"
        ? fila.data.title?.trim() || fila.data.name?.trim()
        : fila.data.overview?.trim();
      if (valor) return valor;
    }
    if (ficha.original_language === lengua) {
      const original = campo === "titulo"
        ? ficha.original_title?.trim() || ficha.original_name?.trim()
        : ficha.overview?.trim();
      if (original) return original;
    }
  }
  return campo === "titulo"
    ? ficha.title?.trim() || ficha.name?.trim() || sinTitulo(idioma)
    : ficha.overview?.trim() || null;
}

function posterLocalizado(ficha: FichaTMDB, idioma: Idioma) {
  const idiomas = idioma === "es" ? ["es", "en", null] : ["en", null];
  for (const lengua of idiomas) {
    const imagen = (ficha.images?.posters ?? [])
      .filter((poster) => poster.iso_639_1 === lengua && poster.file_path)
      .sort((a, b) => b.vote_average - a.vote_average || b.vote_count - a.vote_count)[0];
    if (imagen) return imagen.file_path;
  }
  return ficha.poster_path;
}

// React cache deduplica únicamente durante el render actual. La caché de fetch
// sigue siendo de una hora por URL y no depende de cookies ni de datos de sala.
const obtenerFichaLocalizada = cache(async (
  tipo: TipoCatalogo,
  id: number,
  idioma: Idioma,
) => {
  const parametros = new URLSearchParams({
    language: IDIOMA_TMDB[idioma],
    append_to_response: "images,translations,videos",
    include_image_language: idioma === "es" ? "es,en,null" : "en,null",
  });
  const ficha = await consultarTMDB<FichaTMDB>(`/${tipo}/${id}?${parametros}`);
  return {
    titulo: textoLocalizado(ficha, idioma, "titulo") || sinTitulo(idioma),
    poster: posterLocalizado(ficha, idioma),
    fechaEstreno: (tipo === "movie" ? ficha.release_date : ficha.first_air_date) || null,
    sinopsis: textoLocalizado(ficha, idioma, "sinopsis"),
    videos: ficha.videos?.results ?? [],
    creadores: (ficha.created_by ?? [])
      .filter((persona) => persona.name?.trim())
      .map((persona) => ({ id: persona.id, nombre: persona.name.trim() })),
  };
});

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
  idioma: Idioma = "es",
) {
  const plataformas = await obtenerPlataformasCompartidas(
    anfitrion,
    invitado,
    tipo,
    id,
  );
  if (!plataformas) return null;
  const ruta = `/${tipo}/${id}`;
  const ficha = await obtenerFichaLocalizada(tipo, id, idioma);
  let trailer = elegirTrailer(ficha.videos);
  if (!trailer && idioma === "es") {
    const videos = await consultarTMDB<{ results: VideoTMDB[] }>(
      `${ruta}/videos?language=en-US`,
    ).catch(() => null);
    const alternativa = elegirTrailer(videos?.results ?? []);
    if (alternativa?.official || !trailer) trailer = alternativa;
  }
  return {
    titulo: ficha.titulo,
    poster: ficha.poster,
    sinopsis: ficha.sinopsis,
    fechaEstreno: ficha.fechaEstreno,
    creadores: ficha.creadores,
    trailerUrl: trailer
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}`
      : null,
    ...plataformas,
  };
}

export async function obtenerTituloParaLista(
  tipo: TipoCatalogo,
  id: number,
  idioma: Idioma = "es",
) {
  const ficha = await obtenerFichaLocalizada(tipo, id, idioma);
  return {
    titulo: ficha.titulo,
    poster: ficha.poster,
  };
}
