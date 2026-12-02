import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { obtenerContextoIdioma } from "@/lib/i18n/server";
import type { Idioma } from "@/lib/i18n/config";
import {
  obtenerTextosCartelera,
  formatearTextoCartelera,
} from "@/lib/i18n/cartelera";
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
import FechaEstreno from "./fecha-estreno";
import RepartoTitulo, { CargandoReparto } from "./reparto-titulo";
import {
  EnlaceFichaCartelera,
  VolverCartelera,
  MemoriaCartelera,
} from "./memoria-cartelera";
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

const TIPOS_CARTELERA = ["movie", "tv"] as const;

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

  const { supabase, user, idioma } = await obtenerContextoIdioma();
  const t = obtenerTextosCartelera(idioma);

  if (!user) redirect("/login");

  const { data: sala, error: errorSala } = await supabase
    .from("rooms")
    .select("owner_id, guest_id, redirect_room_id")
    .eq("id", salaId)
    .maybeSingle();

  if (errorSala) throw new Error(t.errorSala);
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
    throw new Error(t.errorSelecciones);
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

  const generos = await obtenerGeneros(tipo, idioma).catch((error: unknown) => {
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
      idioma,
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
          idioma={idioma}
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
    idioma,
  ).catch((error: unknown) => {
    console.error("No se pudo cargar la cartelera:", error);
    return null;
  });

  const separadorFicha = rutaResultados.includes("?") ? "&" : "?";

  return (
    <main
      lang={idioma}
      data-cartelera-resultados={rutaResultados}
      className="relative isolate min-h-dvh overflow-x-clip bg-black px-5 pb-12 pt-6 text-white sm:px-8 sm:pt-10"
    >
      <EstadoSala salaId={salaId} usuarioId={user.id} />
      <MemoriaCartelera
        key={`catalogo-${rutaResultados}`}
        rutaResultados={rutaResultados}
      />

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
            aria-label={t.inicio}
            className="rounded-md text-2xl font-extrabold tracking-[-0.07em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff6474]"
          >
            Cine<span className="text-[#ff4354]">Duo</span>
          </Link>

          <MenuCuenta salaId={salaId} idioma={idioma} />
        </EncabezadoCartelera>

        <h1 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight sm:mt-8 sm:text-5xl">
          {tipo === "tv" ? t.seriesDos : t.peliculasDos}
        </h1>

        <nav
          aria-label={t.tipoCartelera}
          className="mt-5 inline-grid grid-cols-2 gap-1 rounded-[14px] border border-zinc-800 bg-zinc-950 p-1"
        >
          {TIPOS_CARTELERA.map((opcion) => {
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
                {t.tipos[opcion]}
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
            {t.buscarTitulo}
          </label>

          <input
            key={`${tipo}-${generoId}-${busqueda}`}
            id="buscar-titulo"
            name="q"
            type="search"
            defaultValue={busqueda}
            maxLength={100}
            placeholder={tipo === "tv" ? t.buscarSerie : t.buscarPelicula}
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-base text-white placeholder:text-zinc-400 focus:border-[#ff4354] focus:outline-none"
          />

          <button
            type="submit"
            className="min-h-12 shrink-0 rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:active:scale-[0.98]"
          >
            {t.buscar}
          </button>
        </Form>

        {busqueda && (
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-300">
            <span className="min-w-0 break-words">
              {formatearTextoCartelera(t.resultados, { busqueda })}
            </span>
            <Link
              href={enlaceCartelera(1, 0, tipo, "", ORDEN_PREDETERMINADO)}
              prefetch={false}
              scroll={false}
              className="font-semibold text-[#ff6474]"
            >
              {t.limpiar}
            </Link>
          </p>
        )}

        {generos.length > 0 && (
          <nav
            aria-label={t.filtrarGenero}
            className="mt-4 flex gap-2 overflow-x-auto px-0.5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {[{ id: 0, name: t.todos }, ...generos].map((genero) => {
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
          idioma={idioma}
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
            {t.errorCartelera}
          </p>
        ) : (
          <>
            {cartelera.titulos.length === 0 ? (
              <p className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-sm text-zinc-300">
                {cartelera.hayMas ? t.sinCoincidenciasMas : t.sinCoincidencias}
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
                    <article key={`${tipo}-${item.id}`} data-titulo-cartelera={item.id} className="min-w-0">
                      <EnlaceFichaCartelera
                        href={`${rutaResultados}${separadorFicha}titulo=${item.id}`}
                        rutaResultados={rutaResultados}
                        tituloId={item.id}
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
                        <FechaEstreno
                          fecha={item.fechaEstreno}
                          idioma={idioma}
                        />
                      </EnlaceFichaCartelera>

                      {/*coments*/}
                      {/* <div className="mt-2 space-y-1 break-words text-xs leading-relaxed text-zinc-400">
                        <p>
                          <strong className="text-zinc-200">{t.tu}:</strong>{" "}
                          {servicios
                            .map((servicio) => servicio.provider_name)
                            .join(", ")}
                        </p>
                        <p>
                          <strong className="text-zinc-200">{t.pareja}:</strong>{" "}
                          {serviciosPareja
                            .map((servicio) => servicio.provider_name)
                            .join(", ")}
                        </p>
                      </div> */}
                    </article>
                  );
                })}
              </div>
            )}

            {(pagina > 1 || cartelera.hayMas) && (
              <nav aria-label={t.paginas} className="mt-7 flex gap-3">
                {pagina > 1 && (
                  <Link
                    href={enlaceCartelera(pagina - 1)}
                    className="inline-flex min-h-11 items-center rounded-xl border border-zinc-800 bg-zinc-950 px-4 text-sm font-semibold text-[#ff6474]"
                  >
                    {t.anterior}
                  </Link>
                )}
                {cartelera.hayMas && (
                  <Link
                    href={enlaceCartelera(pagina + 1)}
                    className="ml-auto inline-flex min-h-11 items-center rounded-xl border border-zinc-800 bg-zinc-950 px-4 text-sm font-semibold text-[#ff6474]"
                  >
                    {t.siguiente}
                  </Link>
                )}
              </nav>
            )}

            <p className="mt-6 text-xs text-zinc-400">{t.disponibilidad}</p>
          </>
        )}
      </div>
    </main>
  );
}

type FichaTituloProps = {
  ficha: Awaited<ReturnType<typeof obtenerFichaCompartida>> | undefined;
  soyAnfitrion: boolean;
  idioma: Idioma;
  rutaResultados: string;
  salaId: string;
  tipo: TipoCatalogo;
  tituloId: number;
};

function FichaTitulo({
  ficha,
  soyAnfitrion,
  idioma,
  rutaResultados,
  salaId,
  tipo,
  tituloId,
}: FichaTituloProps) {
  const t = obtenerTextosCartelera(idioma);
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
          persona: t.tu,
          servicios: soyAnfitrion
            ? ficha.plataformasAnfitrion
            : ficha.plataformasInvitado,
        },
        {
          persona: t.pareja,
          servicios: soyAnfitrion
            ? ficha.plataformasInvitado
            : ficha.plataformasAnfitrion,
        },
      ]
    : [];

  return (
    <main
      lang={idioma}
      className="relative isolate min-h-dvh overflow-x-clip bg-black px-5 pb-12 pt-5 text-white sm:px-8 sm:pt-8"
    >
      <MemoriaCartelera
        key={`ficha-${rutaResultados}-${tituloId}`}
        rutaResultados={rutaResultados}
        tituloId={tituloId}
      />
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
            aria-label={t.inicio}
            className="rounded-md text-2xl font-extrabold tracking-[-0.07em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff6474]"
          >
            Cine<span className="text-[#ff4354]">Duo</span>
          </Link>

          <MenuCuenta salaId={salaId} idioma={idioma} />
        </EncabezadoCartelera>
        <VolverCartelera
          rutaResultados={rutaResultados}
          tituloId={tituloId}
          className="inline-flex min-h-11 items-center mt-3 gap-2 rounded-xl border border-white/10 bg-black/70 px-3 text-sm font-semibold text-[#ff6474] hover:border-[#ff4354] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6474]"
        >
          <span aria-hidden="true">←</span>
          {t.volver}
        </VolverCartelera>

        {ficha ? (
          <article className="mt-7">
            <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-end sm:gap-8 sm:text-left">
              {posterUrl && (
                <Image
                  src={posterUrl}
                  alt={formatearTextoCartelera(t.poster, {
                    titulo: ficha.titulo,
                  })}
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
                <FechaEstreno
                  fecha={ficha.fechaEstreno}
                  idioma={idioma}
                  className="mt-2 text-sm text-zinc-400"
                />
                <AccionesTitulo
                  salaId={salaId}
                  tipo={tipo}
                  tituloId={tituloId}
                  tituloNombre={ficha.titulo}
                  poster={ficha.poster}
                />
                <BotonRetar
                  salaId={salaId}
                  tipo={tipo}
                  tituloId={tituloId}
                  idioma={idioma}
                />
              </div>
            </div>

            {ficha.trailerUrl && (
              <section aria-labelledby="ficha-trailer" className="mt-8">
                <h2 id="ficha-trailer" className="text-lg font-bold">
                  {t.trailer}
                </h2>

                {trailerEmbedUrl && (
                  <div className="mt-3 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
                    <iframe
                      src={`${trailerEmbedUrl}?playsinline=1`}
                      title={formatearTextoCartelera(t.trailerTitulo, {
                        titulo: ficha.titulo,
                      })}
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
                  {t.abrirYoutube}
                </a>
              </section>
            )}

            <div className="mt-8 grid gap-7 border-t border-zinc-900 pt-6 md:grid-cols-[minmax(0,1fr)_17rem] md:gap-8">
              <section aria-labelledby="ficha-sinopsis">
                <h2 id="ficha-sinopsis" className="text-lg font-bold">
                  {t.sinopsis}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300 sm:text-base">
                  {ficha.sinopsis ?? t.sinSinopsis}
                </p>
              </section>

              <section aria-labelledby="ficha-disponibilidad">
                <h2 id="ficha-disponibilidad" className="text-lg font-bold">
                  {t.dondeVer}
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

                <p className="mt-3 text-xs text-zinc-500">{t.disponibilidad}</p>
              </section>
            </div>
            <Suspense fallback={<CargandoReparto idioma={idioma} />}>
              <RepartoTitulo
                tipo={tipo}
                tituloId={tituloId}
                idioma={idioma}
                creadores={ficha.creadores}
              />
            </Suspense>
          </article>
        ) : (
          <p
            role={ficha === null ? "status" : "alert"}
            className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-sm text-zinc-300"
          >
            {ficha === null ? t.tituloNoDisponible : t.errorFicha}
          </p>
        )}
      </div>
    </main>
  );
}
