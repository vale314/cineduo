import type { Idioma } from "./config";

const es = {
  inicio: "CineDuo, inicio de la cartelera",
  peliculasDos: "Películas para los dos",
  seriesDos: "Series para los dos",
  tipos: { movie: "Películas", tv: "Series" },
  tipoCartelera: "Tipo de cartelera",
  buscarTitulo: "Buscar por título",
  buscarPelicula: "Buscar una película…",
  buscarSerie: "Buscar una serie…",
  buscar: "Buscar",
  resultados: "Resultados para «{busqueda}»",
  limpiar: "Limpiar búsqueda",
  filtrarGenero: "Filtrar por género",
  todos: "Todos",
  ordenar: "Ordenar por",
  orden: {
    populares: "Más populares",
    estrenos: "Estrenos recientes",
    valoradas: "Mejor valoradas",
    "titulo-az": "Título A–Z",
    "titulo-za": "Título Z–A",
  },
  relevancia: "Relevancia",
  notaBusqueda: "Las búsquedas se ordenan por relevancia.",
  notaValoradas: "Calificaciones de TMDB con al menos 200 votos.",
  ordenando: "Ordenando títulos…",
  errorCartelera: "No pudimos cargar la cartelera. Recarga la página para intentarlo otra vez.",
  sinCoincidenciasMas: "Esta página no tiene coincidencias. Prueba la siguiente.",
  sinCoincidencias: "No encontramos coincidencias en esta página.",
  tu: "Tú",
  pareja: "Tu pareja",
  paginas: "Páginas de la cartelera",
  anterior: "← Anterior",
  siguiente: "Siguiente →",
  disponibilidad: "Disponibilidad de JustWatch vía TMDB.",
  volver: "Volver a la cartelera",
  poster: "Póster de {titulo}",
  trailerTitulo: "Tráiler de {titulo}",
  trailer: "Tráiler",
  abrirYoutube: "Abrir en YouTube",
  sinopsis: "Sinopsis",
  sinSinopsis: "No hay una sinopsis disponible.",
  dondeVer: "Dónde verlo",
  reparto: {
    titulo: "Actores",
    director: "Director",
    directores: "Directores",
    creador: "Creador",
    creadores: "Creadores",
    cargando: "Cargando reparto…",
    sinReparto: "No hay reparto disponible para este título.",
    errorCargar: "No pudimos cargar el reparto. Inténtalo al recargar la página.",
  },
  tituloNoDisponible: "Este título ya no aparece incluido para los dos.",
  errorFicha: "No pudimos cargar la ficha. Recarga la página para volver a intentar.",
  errorSala: "No se pudo cargar la sala.",
  errorSelecciones: "No se pudieron cargar las selecciones de la sala.",
  retos: {
    retar: "Retar a mi pareja",
    elegirModo: "¿Cómo elegimos el juego?",
    ruleta: "Ruleta",
    parejaElige: "Que mi pareja elija",
    enviando: "Enviando…",
    enviar: "Enviar reto",
    cerrar: "Cerrar ventana",
    errorConfirmar: "No pudimos confirmar el envío. Inténtalo otra vez.",
  },
};

export type TextosCartelera = typeof es;

const en: TextosCartelera = {
  inicio: "CineDuo, catalog home",
  peliculasDos: "Movies for both of you",
  seriesDos: "TV shows for both of you",
  tipos: { movie: "Movies", tv: "TV shows" },
  tipoCartelera: "Catalog type",
  buscarTitulo: "Search by title",
  buscarPelicula: "Search for a movie…",
  buscarSerie: "Search for a TV show…",
  buscar: "Search",
  resultados: "Results for “{busqueda}”",
  limpiar: "Clear search",
  filtrarGenero: "Filter by genre",
  todos: "All",
  ordenar: "Sort by",
  orden: {
    populares: "Most popular",
    estrenos: "Latest releases",
    valoradas: "Top rated",
    "titulo-az": "Title A–Z",
    "titulo-za": "Title Z–A",
  },
  relevancia: "Relevance",
  notaBusqueda: "Search results are sorted by relevance.",
  notaValoradas: "TMDB ratings with at least 200 votes.",
  ordenando: "Sorting titles…",
  errorCartelera: "We couldn't load the catalog. Reload the page to try again.",
  sinCoincidenciasMas: "There are no matches on this page. Try the next one.",
  sinCoincidencias: "We couldn't find any matches on this page.",
  tu: "You",
  pareja: "Your partner",
  paginas: "Catalog pages",
  anterior: "← Previous",
  siguiente: "Next →",
  disponibilidad: "Streaming availability from JustWatch via TMDB.",
  volver: "Back to catalog",
  poster: "Poster for {titulo}",
  trailerTitulo: "Trailer for {titulo}",
  trailer: "Trailer",
  abrirYoutube: "Open on YouTube",
  sinopsis: "Synopsis",
  sinSinopsis: "No synopsis is available.",
  dondeVer: "Where to watch",
  reparto: {
    titulo: "Cast",
    director: "Director",
    directores: "Directors",
    creador: "Creator",
    creadores: "Creators",
    cargando: "Loading cast…",
    sinReparto: "No cast information is available for this title.",
    errorCargar: "We couldn't load the cast. Reload the page to try again.",
  },
  tituloNoDisponible: "This title is no longer included for both of you.",
  errorFicha: "We couldn't load the details. Reload the page to try again.",
  errorSala: "We couldn't load the room.",
  errorSelecciones: "We couldn't load the room's streaming selections.",
  retos: {
    retar: "Challenge my partner",
    elegirModo: "How do we choose the game?",
    ruleta: "Roulette",
    parejaElige: "Let my partner choose",
    enviando: "Sending…",
    enviar: "Send challenge",
    cerrar: "Close window",
    errorConfirmar: "We couldn't confirm the challenge was sent. Please try again.",
  },
};

const textos: Record<Idioma, TextosCartelera> = { es, en };

export function obtenerTextosCartelera(idioma: Idioma): TextosCartelera {
  return textos[idioma];
}

const erroresCrearRetoEn: Record<string, string> = {
  "Revisa el título e inténtalo otra vez.": "Check the title and try again.",
  "Ambos deben guardar sus plataformas antes de enviar un reto.":
    "Both of you must save your streaming services before sending a challenge.",
  "Este título ya no aparece disponible para los dos.":
    "This title is no longer available for both of you.",
  "Ya tienen un reto activo. Ábrelo desde el círculo.":
    "You already have an active challenge. Open it from the circle.",
  "No pudimos enviar el reto. Inténtalo otra vez.":
    "We couldn't send the challenge. Please try again.",
  "No pudimos preparar el reto. Inténtalo otra vez.":
    "We couldn't prepare the challenge. Please try again.",
};

export function traducirErrorCrearReto(mensaje: string, idioma: Idioma): string {
  return idioma === "es"
    ? mensaje || es.retos.errorConfirmar
    : erroresCrearRetoEn[mensaje] || en.retos.errorConfirmar;
}

export function formatearTextoCartelera(
  plantilla: string,
  valores: Record<string, string>,
): string {
  return plantilla.replace(/\{(\w+)\}/g, (coincidencia, clave: string) =>
    Object.prototype.hasOwnProperty.call(valores, clave)
      ? valores[clave]
      : coincidencia,
  );
}
