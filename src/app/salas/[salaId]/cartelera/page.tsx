import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSupabase } from "@/lib/supabase/server";
import {
  obtenerFichaCompartida,
  obtenerGeneros,
  obtenerTitulosCompartidos,
  type TipoCatalogo,
} from "@/lib/tmdb/cartelera";
import {
  normalizarOrden,
  ORDENES_CARTELERA,
  ORDEN_PREDETERMINADO,
  type OrdenCartelera,
} from "@/lib/tmdb/orden-cartelera";
import Loading from "../../../loading";

import EstadoSala from "../../estado-sala";
import MenuCuenta from "../../../components/menu-cuenta";
import EncabezadoCartelera from "./encabezado-cartelera";
import SelectorOrden from "./selector-orden";
import AccionesTitulo from "../favoritos/acciones-titulo";
import BotonRetar from "../retos/boton-retar";

type Props = {
  params: Promise<{ salaId: string }>;
  searchParams: Promise<{
    pagina?: string;
    genero?: string;
    tipo?: string;
    q?: string | string[];
    titulo?: string;
    orden?: string | string[];
  }>;
};

const TIPOS_CARTELERA = [
  { tipo: "movie", etiqueta: "Películas" },
  { tipo: "tv", etiqueta: "Series" },
] as const;

export default function CarteleraPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <ContenidoCartelera {...props} />
    </Suspense>
  );
}

async function ContenidoCartelera({ params, searchParams }: Props) {
  const { salaId } = await params;

  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(salaId)) {
    redirect("/salas");
  }

  const rutaSala = `/salas?sala=${salaId}`;
  const rutaCartelera = `/salas/${salaId}/cartelera`;

  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: sala, error: errorSala } = await supabase
    .from("rooms")
    .select("owner_id, guest_id, redirect_room_id")
    .eq("id", salaId)
    .maybeSingle();

  if (errorSala) throw new Error("No se pudo cargar la sala.");
  if (!sala) redirect("/salas");

  if (user.id !== sala.owner_id && user.id !== sala.guest_id) {
    redirect("/salas");
  }
  if (sala.redirect_room_id) {
    const filtros = new URLSearchParams();

    for (const [clave, valor] of Object.entries(await searchParams)) {
      if (typeof valor === "string") filtros.set(clave, valor);
    }

    const consulta = filtros.toString();
    const ruta = `/salas/${sala.redirect_room_id}/cartelera`;
    redirect(consulta ? `${ruta}?${consulta}` : ruta);
  }

  if (!sala.guest_id) redirect(rutaSala);

  const { data: preferencias, error: errorPreferencias } = await supabase
    .from("room_preferences")
    .select("user_id, country_code, provider_ids, is_ready")
    .eq("room_id", salaId);

  if (errorPreferencias) {
    throw new Error("No se pudieron cargar las selecciones de la sala.");
  }

  const anfitrion = preferencias.find((fila) => fila.user_id === sala.owner_id);
  const invitado = preferencias.find((fila) => fila.user_id === sala.guest_id);

  if (!anfitrion?.is_ready || !invitado?.is_ready) redirect(rutaSala);

  const soyAnfitrion = user.id === sala.owner_id;
  const {
    pagina: paginaParam,
    genero: generoParam,
    tipo: tipoParam,
    q,
    titulo: tituloParam,
    orden: ordenParam,
  } = await searchParams;

  const tipo: TipoCatalogo =
    tipoParam === "series" || tipoParam === "tv" ? "tv" : "movie";
  const busqueda = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const orden = busqueda ? ORDEN_PREDETERMINADO : normalizarOrden(ordenParam);

  const generos = await obtenerGeneros(tipo).catch((error: unknown) => {
    console.error("No se pudieron cargar los géneros:", error);
    return [];
  });

  const generoId =
    generos.find((genero) => String(genero.id) === generoParam)?.id ?? 0;

  const paginaSolicitada = Number(paginaParam ?? 1);
  const pagina =
    Number.isInteger(paginaSolicitada) &&
    paginaSolicitada >= 1 &&
    paginaSolicitada <= 500
      ? paginaSolicitada
      : 1;

  function enlaceCartelera(
    paginaDestino: number,
    generoDestino = generoId,
    tipoDestino: TipoCatalogo = tipo,
    texto = busqueda,
    ordenDestino: OrdenCartelera = orden,
  ) {
    const filtros = new URLSearchParams();

    if (tipoDestino === "tv") filtros.set("tipo", "series");
    if (generoDestino) filtros.set("genero", String(generoDestino));
    if (texto) filtros.set("q", texto);
    if (!texto && ordenDestino !== ORDEN_PREDETERMINADO) {
      filtros.set("orden", ordenDestino);
    }
    if (paginaDestino > 1) filtros.set("pagina", String(paginaDestino));

    const consulta = filtros.toString();
    return consulta ? `${rutaCartelera}?${consulta}` : rutaCartelera;
  }

  const rutaResultados = enlaceCartelera(pagina);
  const tituloId = Number(tituloParam);

  if (
    Number.isSafeInteger(tituloId) &&
    tituloId > 0 &&
    tituloId <= 2147483647
  ) {
    const ficha = await obtenerFichaCompartida(
      anfitrion,
      invitado,
      tipo,
      tituloId,
    ).catch((error: unknown) => {
      console.error("No se pudo cargar la ficha:", error);
      return undefined;
    });

    return (
      <>
        <EstadoSala
          salaId={salaId}
          usuarioId={user.id}
          tituloActual={
            ficha
              ? {
                  id: tituloId,
                  tipo,
                  titulo: ficha.titulo,
                  poster: ficha.poster,
                }
              : null
          }
        />

        <FichaTitulo
          ficha={ficha}
          soyAnfitrion={soyAnfitrion}
          rutaResultados={rutaResultados}
          salaId={salaId}
          tipo={tipo}
          tituloId={tituloId}
        />
      </>
    );
  }

  const cartelera = await obtenerTitulosCompartidos(
    anfitrion,
    invitado,
    tipo,
    pagina,
    generoId || undefined,
    busqueda,
    orden,
  ).catch((error: unknown) => {
    console.error("No se pudo cargar la cartelera:", error);
    return null;
  });

  const separadorFicha = rutaResultados.includes("?") ? "&" : "?";

  return (
    <main className="relative isolate min-h-dvh overflow-x-clip bg-black px-5 pb-12 pt-6 text-white sm:px-8 sm:pt-10">
      <EstadoSala salaId={salaId} usuarioId={user.id} />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96"
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at 45% 0%, #580b17 0%, #280408 34%, transparent 75%)",
          }}
        />
        <div
          className="absolute inset-0 opacity-60 motion-safe:animate-pulse"
          style={{
            backgroundImage: [
              "radial-gradient(circle at 11% 24%, #fff9 1px, transparent 2px)",
              "radial-gradient(circle at 24% 9%, #ff8995 1px, transparent 3px)",
              "radial-gradient(circle at 53% 17%, #fff8 1px, transparent 2px)",
              "radial-gradient(circle at 74% 10%, #fff9 1px, transparent 2px)",
              "radial-gradient(circle at 89% 33%, #ff8995 1px, transparent 3px)",
            ].join(", "),
            animationDuration: "7s",
          }}
        />
      </div>

      <div className="mx-auto w-full max-w-5xl">
        <EncabezadoCartelera>
          <Link
            href={`${rutaCartelera}#inicio-cartelera`}
            aria-label="CineDuo, inicio de la cartelera"
            className="rounded-md text-2xl font-extrabold tracking-[-0.07em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff6474]"
          >
            Cine<span className="text-[#ff4354]">Duo</span>
          </Link>

          <MenuCuenta salaId={salaId} />
        </EncabezadoCartelera>

        <h1 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight sm:mt-8 sm:text-5xl">
          {tipo === "tv" ? "Series para los dos" : "Películas para los dos"}
        </h1>

        <nav
          aria-label="Tipo de cartelera"
          className="mt-5 inline-grid grid-cols-2 gap-1 rounded-[14px] border border-zinc-800 bg-zinc-950 p-1"
        >
          {TIPOS_CARTELERA.map(({ tipo: opcion, etiqueta }) => {
            const activo = tipo === opcion;

            return (
              <Link
                key={opcion}
                href={enlaceCartelera(1, 0, opcion, "", ORDEN_PREDETERMINADO)}
                prefetch={false}
                scroll={false}
                aria-current={activo ? "page" : undefined}
                className={`inline-flex min-h-11 items-center justify-center rounded-[10px] px-4 text-sm font-bold focus-visible:outline-2 focus-visible:outline-[#ff6474] ${
                  activo
                    ? "bg-linear-to-b from-[#d5152b] to-[#ab0c20] text-white"
                    : "text-zinc-300 hover:bg-white/10"
                }`}
              >
                {etiqueta}
              </Link>
            );
          })}
        </nav>

        <Form
          action={rutaCartelera}
          scroll={false}
          role="search"
          className="mt-4 flex gap-2"
        >
          {tipo === "tv" && <input type="hidden" name="tipo" value="series" />}

          <label htmlFor="buscar-titulo" className="sr-only">
            Buscar por título
          </label>

          <input
            key={`${tipo}-${generoId}-${busqueda}`}
            id="buscar-titulo"
            name="q"
            type="search"
            defaultValue={busqueda}
            maxLength={100}
            placeholder={
              tipo === "tv" ? "Buscar una serie…" : "Buscar una película…"
            }
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-base text-white placeholder:text-zinc-400 focus:border-[#ff4354] focus:outline-none"
          />

          <button
            type="submit"
            className="min-h-12 shrink-0 rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:active:scale-[0.98]"
          >
            Buscar
          </button>
        </Form>

        {busqueda && (
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-300">
            <span className="min-w-0 break-words">
              Resultados para «{busqueda}»
            </span>
            <Link
              href={enlaceCartelera(1, 0, tipo, "", ORDEN_PREDETERMINADO)}
              prefetch={false}
              scroll={false}
              className="font-semibold text-[#ff6474]"
            >
              Limpiar búsqueda
            </Link>
          </p>
        )}

        {generos.length > 0 && (
          <nav
            aria-label="Filtrar por género"
            className="mt-4 flex gap-2 overflow-x-auto px-0.5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {[{ id: 0, name: "Todos" }, ...generos].map((genero) => {
              const activo = genero.id === generoId;

              return (
                <Link
                  key={genero.id}
                  href={enlaceCartelera(
                    1,
                    genero.id,
                    tipo,
                    "",
                    ORDEN_PREDETERMINADO,
                  )}
                  prefetch={false}
                  scroll={false}
                  aria-current={activo ? "true" : undefined}
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#ff6474] ${
                    activo
                      ? "border-[#ff4354] bg-[#360b13] text-[#ffb4bd]"
                      : "border-zinc-800 bg-zinc-950 text-zinc-200 hover:border-zinc-500"
                  }`}
                >
                  {genero.name}
                </Link>
              );
            })}
          </nav>
        )}

        <SelectorOrden
          key={`${tipo}-${generoId}-${busqueda}-${orden}`}
          orden={orden}
          enBusqueda={Boolean(busqueda)}
          opciones={ORDENES_CARTELERA.map(({ valor }) => ({
            valor,
            href: enlaceCartelera(1, generoId, tipo, "", valor),
          }))}
        />

        {cartelera === null ? (
          <p
            role="alert"
            className="mt-6 rounded-xl border border-red-900 bg-red-950/50 p-4 text-sm text-red-200"
          >
            No pudimos cargar la cartelera. Recarga la página para intentarlo
            otra vez.
          </p>
        ) : (
          <>
            {cartelera.titulos.length === 0 ? (
              <p className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-sm text-zinc-300">
                {cartelera.hayMas
                  ? "Esta página no tiene coincidencias. Prueba la siguiente."
                  : "No encontramos coincidencias en esta página."}
              </p>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
                {cartelera.titulos.map((item) => {
                  const servicios = soyAnfitrion
                    ? item.plataformasAnfitrion
                    : item.plataformasInvitado;

                  const serviciosPareja = soyAnfitrion
                    ? item.plataformasInvitado
                    : item.plataformasAnfitrion;

                  return (
                    <article key={`${tipo}-${item.id}`} className="min-w-0">
                      <Link
                        href={`${rutaResultados}${separadorFicha}titulo=${item.id}`}
                        prefetch={false}
                        className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff6474]"
                      >
                        <div className="aspect-[2/3] overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 group-hover:border-[#ff4354] motion-safe:transition-colors">
                          {item.poster && (
                            <Image
                              src={`https://image.tmdb.org/t/p/w342${item.poster}`}
                              alt=""
                              width={342}
                              height={513}
                              unoptimized
                              className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.04]"
                            />
                          )}
                        </div>

                        <h2 className="mt-2.5 break-words text-sm font-bold leading-snug text-white sm:text-base">
                          {item.titulo}
                        </h2>
                      </Link>

                      <div className="mt-2 space-y-1 break-words text-xs leading-relaxed text-zinc-400">
                        <p>
                          <strong className="text-zinc-200">Tú:</strong>{" "}
                          {servicios
                            .map((servicio) => servicio.provider_name)
                            .join(", ")}
                        </p>
                        <p>
                          <strong className="text-zinc-200">Tu pareja:</strong>{" "}
                          {serviciosPareja
                            .map((servicio) => servicio.provider_name)
                            .join(", ")}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {(pagina > 1 || cartelera.hayMas) && (
              <nav
                aria-label="Páginas de la cartelera"
                className="mt-7 flex gap-3"
              >
                {pagina > 1 && (
                  <Link
                    href={enlaceCartelera(pagina - 1)}
                    className="inline-flex min-h-11 items-center rounded-xl border border-zinc-800 bg-zinc-950 px-4 text-sm font-semibold text-[#ff6474]"
                  >
                    ← Anterior
                  </Link>
                )}
                {cartelera.hayMas && (
                  <Link
                    href={enlaceCartelera(pagina + 1)}
                    className="ml-auto inline-flex min-h-11 items-center rounded-xl border border-zinc-800 bg-zinc-950 px-4 text-sm font-semibold text-[#ff6474]"
                  >
                    Siguiente →
                  </Link>
                )}
              </nav>
            )}

            <p className="mt-6 text-xs text-zinc-400">
              Disponibilidad de JustWatch vía TMDB.
            </p>
          </>
        )}
      </div>
    </main>
  );
}

type FichaTituloProps = {
  ficha: Awaited<ReturnType<typeof obtenerFichaCompartida>> | undefined;
  soyAnfitrion: boolean;
  rutaResultados: string;
  salaId: string;
  tipo: TipoCatalogo;
  tituloId: number;
};

function FichaTitulo({
  ficha,
  soyAnfitrion,
  rutaResultados,
  salaId,
  tipo,
  tituloId,
}: FichaTituloProps) {
  const posterUrl = ficha?.poster
    ? `https://image.tmdb.org/t/p/w342${ficha.poster}`
    : null;

  const trailerId = ficha?.trailerUrl
    ? new URL(ficha.trailerUrl).searchParams.get("v")
    : null;

  const trailerEmbedUrl =
    trailerId && /^[A-Za-z0-9_-]{11}$/.test(trailerId)
      ? `https://www.youtube-nocookie.com/embed/${trailerId}`
      : null;

  const plataformas = ficha
    ? [
        {
          persona: "Tú",
          servicios: soyAnfitrion
            ? ficha.plataformasAnfitrion
            : ficha.plataformasInvitado,
        },
        {
          persona: "Tu pareja",
          servicios: soyAnfitrion
            ? ficha.plataformasInvitado
            : ficha.plataformasAnfitrion,
        },
      ]
    : [];

  return (
    <main className="relative isolate min-h-dvh overflow-x-clip bg-black px-5 pb-12 pt-5 text-white sm:px-8 sm:pt-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] overflow-hidden"
      >
        {posterUrl && (
          <Image
            src={posterUrl}
            alt=""
            width={342}
            height={513}
            unoptimized
            className="absolute inset-0 h-full w-full scale-110 object-cover object-top opacity-35 blur-2xl"
          />
        )}

        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(180deg, #0003 0%, transparent 35%, #000 100%), radial-gradient(ellipse at 50% 0%, #580b17b3 0%, transparent 72%)",
          }}
        />
      </div>

      <div className="mx-auto w-full max-w-4xl">
        <EncabezadoCartelera>
          <Link
            href={`/salas/${salaId}/cartelera#inicio-cartelera`}
            aria-label="CineDuo, inicio de la cartelera"
            className="rounded-md text-2xl font-extrabold tracking-[-0.07em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff6474]"
          >
            Cine<span className="text-[#ff4354]">Duo</span>
          </Link>

          <MenuCuenta salaId={salaId} />
        </EncabezadoCartelera>
        <Link
          href={rutaResultados}
          className="inline-flex min-h-11 items-center mt-3 gap-2 rounded-xl border border-white/10 bg-black/70 px-3 text-sm font-semibold text-[#ff6474] hover:border-[#ff4354] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6474]"
        >
          <span aria-hidden="true">←</span>
          Volver a la cartelera
        </Link>

        {ficha ? (
          <article className="mt-7">
            <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-end sm:gap-8 sm:text-left">
              {posterUrl && (
                <Image
                  src={posterUrl}
                  alt={`Póster de ${ficha.titulo}`}
                  width={342}
                  height={513}
                  unoptimized
                  className="aspect-[2/3] w-36 shrink-0 rounded-2xl border border-white/15 object-cover shadow-[0_18px_48px_#0009] sm:w-48"
                />
              )}

              <div className="min-w-0">
                <h1 className="break-words text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                  {ficha.titulo}
                </h1>
                <AccionesTitulo
                  salaId={salaId}
                  tipo={tipo}
                  tituloId={tituloId}
                />
                <BotonRetar salaId={salaId} tipo={tipo} tituloId={tituloId} />
              </div>
            </div>

            {ficha.trailerUrl && (
              <section aria-labelledby="ficha-trailer" className="mt-8">
                <h2 id="ficha-trailer" className="text-lg font-bold">
                  Tráiler
                </h2>

                {trailerEmbedUrl && (
                  <div className="mt-3 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
                    <iframe
                      src={`${trailerEmbedUrl}?playsinline=1`}
                      title={`Tráiler de ${ficha.titulo}`}
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allow="encrypted-media; picture-in-picture; fullscreen"
                      allowFullScreen
                      className="block aspect-video min-h-[200px] w-full"
                    />
                  </div>
                )}

                <a
                  href={ficha.trailerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#ff6474]"
                >
                  Abrir en YouTube
                </a>
              </section>
            )}

            <div className="mt-8 grid gap-7 border-t border-zinc-900 pt-6 md:grid-cols-[minmax(0,1fr)_17rem] md:gap-8">
              <section aria-labelledby="ficha-sinopsis">
                <h2 id="ficha-sinopsis" className="text-lg font-bold">
                  Sinopsis
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300 sm:text-base">
                  {ficha.sinopsis ?? "No hay una sinopsis disponible."}
                </p>
              </section>

              <section aria-labelledby="ficha-disponibilidad">
                <h2 id="ficha-disponibilidad" className="text-lg font-bold">
                  Dónde verlo
                </h2>

                <dl className="mt-3 divide-y divide-zinc-800 rounded-2xl border border-zinc-800 bg-zinc-950 px-4">
                  {plataformas.map(({ persona, servicios }) => (
                    <div
                      key={persona}
                      className="grid grid-cols-[5rem_minmax(0,1fr)] items-start gap-3 py-3.5 text-sm"
                    >
                      <dt className="font-semibold text-white">{persona}</dt>
                      <dd className="break-words text-zinc-300">
                        {servicios
                          .map((servicio) => servicio.provider_name)
                          .join(", ")}
                      </dd>
                    </div>
                  ))}
                </dl>

                <p className="mt-3 text-xs text-zinc-500">
                  Disponibilidad de JustWatch vía TMDB.
                </p>
              </section>
            </div>
          </article>
        ) : (
          <p
            role={ficha === null ? "status" : "alert"}
            className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-sm text-zinc-300"
          >
            {ficha === null
              ? "Este título ya no aparece incluido para los dos."
              : "No pudimos cargar la ficha. Recarga la página para volver a intentar."}
          </p>
        )}
      </div>
    </main>
  );
}
