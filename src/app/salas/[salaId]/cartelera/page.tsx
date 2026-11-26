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
import Loading from "../../../loading";

type Props = {
  params: Promise<{ salaId: string }>;
  searchParams: Promise<{
    pagina?: string;
    genero?: string;
    tipo?: string;
    q?: string | string[];
    titulo?: string;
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
    .select("owner_id, guest_id")
    .eq("id", salaId)
    .maybeSingle();

  if (errorSala) throw new Error("No se pudo cargar la sala.");
  if (!sala) redirect("/salas");

  if (user.id !== sala.owner_id && user.id !== sala.guest_id) {
    redirect("/salas");
  }

  if (!sala.guest_id) redirect(rutaSala);

  const { data: preferencias, error: errorPreferencias } = await supabase
    .from("room_preferences")
    .select("user_id, country_code, provider_ids")
    .eq("room_id", salaId);

  if (errorPreferencias) {
    throw new Error("No se pudieron cargar las selecciones de la sala.");
  }

  const anfitrion = preferencias.find((fila) => fila.user_id === sala.owner_id);
  const invitado = preferencias.find((fila) => fila.user_id === sala.guest_id);

  if (!anfitrion || !invitado) redirect(rutaSala);

  const soyAnfitrion = user.id === sala.owner_id;
  const {
    pagina: paginaParam,
    genero: generoParam,
    tipo: tipoParam,
    q,
    titulo: tituloParam,
  } = await searchParams;

  const tipo: TipoCatalogo = tipoParam === "series" ? "tv" : "movie";
  const busqueda = typeof q === "string" ? q.trim().slice(0, 100) : "";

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
  ) {
    const filtros = new URLSearchParams();

    if (tipoDestino === "tv") filtros.set("tipo", "series");
    if (generoDestino) filtros.set("genero", String(generoDestino));
    if (texto) filtros.set("q", texto);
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
      <FichaTitulo
        ficha={ficha}
        soyAnfitrion={soyAnfitrion}
        rutaResultados={rutaResultados}
      />
    );
  }

  const cartelera = await obtenerTitulosCompartidos(
    anfitrion,
    invitado,
    tipo,
    pagina,
    generoId || undefined,
    busqueda,
  ).catch((error: unknown) => {
    console.error("No se pudo cargar la cartelera:", error);
    return null;
  });

  const separadorFicha = rutaResultados.includes("?") ? "&" : "?";

  return (
    <main className="min-h-dvh bg-[#151319] px-5 py-8 text-white sm:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/salas" className="text-sm font-semibold text-[#ff907e]">
            ← Mis salas
          </Link>
          <Link
            href={`${rutaSala}&editar=1`}
            className="rounded-xl border border-zinc-700 px-3 py-2 text-sm"
          >
            Cambiar plataformas
          </Link>
        </header>

        <h1 className="mt-8 text-3xl font-bold tracking-tight sm:text-4xl">
          {tipo === "tv" ? "Series para los dos" : "Películas para los dos"}
        </h1>

        <nav aria-label="Tipo de cartelera" className="mt-4 flex gap-2">
          {TIPOS_CARTELERA.map(({ tipo: opcion, etiqueta }) => {
            const activo = tipo === opcion;

            return (
              <Link
                key={opcion}
                href={enlaceCartelera(1, 0, opcion, "")}
                prefetch={false}
                scroll={false}
                aria-current={activo ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-semibold ${
                  activo
                    ? "border-[#ff907e] bg-[#ff907e] text-zinc-950"
                    : "border-zinc-700 bg-white/5 text-zinc-200 hover:border-zinc-500"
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
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-zinc-700 bg-white/5 px-3 text-base placeholder:text-zinc-400 focus:border-[#ff907e]"
          />
          <button
            type="submit"
            className="min-h-11 shrink-0 rounded-xl bg-[#ff907e] px-4 text-sm font-semibold text-zinc-950"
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
              href={enlaceCartelera(1, generoId, tipo, "")}
              prefetch={false}
              scroll={false}
              className="font-semibold text-[#ff907e]"
            >
              Limpiar búsqueda
            </Link>
          </p>
        )}

        {generos.length > 0 && (
          <nav
            aria-label="Filtrar por género"
            className="mt-4 flex gap-2 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {[{ id: 0, name: "Todos" }, ...generos].map((genero) => {
              const activo = genero.id === generoId;

              return (
                <Link
                  key={genero.id}
                  href={enlaceCartelera(1, genero.id, tipo, "")}
                  prefetch={false}
                  scroll={false}
                  aria-current={activo ? "true" : undefined}
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold ${
                    activo
                      ? "border-[#ff907e] bg-[#ff907e] text-zinc-950"
                      : "border-zinc-700 bg-white/5 text-zinc-200 hover:border-zinc-500"
                  }`}
                >
                  {genero.name}
                </Link>
              );
            })}
          </nav>
        )}

        {cartelera === null ? (
          <p role="alert" className="mt-5 text-sm text-red-300">
            No pudimos cargar la cartelera. Recarga la página para intentarlo
            otra vez.
          </p>
        ) : (
          <>
            {cartelera.titulos.length === 0 ? (
              <p className="mt-5 text-sm text-zinc-300">
                {cartelera.hayMas
                  ? "Esta página no tiene coincidencias. Prueba la siguiente."
                  : "No encontramos coincidencias en esta página."}
              </p>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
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
                        className="block rounded-xl focus-visible:outline-2 focus-visible:outline-[#ff907e]"
                      >
                        {item.poster ? (
                          <Image
                            src={`https://image.tmdb.org/t/p/w342${item.poster}`}
                            alt=""
                            width={342}
                            height={513}
                            unoptimized
                            className="aspect-[2/3] w-full rounded-xl object-cover"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="aspect-[2/3] rounded-xl bg-white/5"
                          />
                        )}

                        <h2 className="mt-2 font-semibold">{item.titulo}</h2>
                      </Link>

                      <p className="mt-1 text-xs text-zinc-300">
                        <strong>Tú:</strong>{" "}
                        {servicios
                          .map((servicio) => servicio.provider_name)
                          .join(", ")}
                      </p>
                      <p className="mt-1 text-xs text-zinc-300">
                        <strong>Tu pareja:</strong>{" "}
                        {serviciosPareja
                          .map((servicio) => servicio.provider_name)
                          .join(", ")}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}

            {(pagina > 1 || cartelera.hayMas) && (
              <nav
                aria-label="Páginas de la cartelera"
                className="mt-6 flex gap-4"
              >
                {pagina > 1 && (
                  <Link
                    href={enlaceCartelera(pagina - 1)}
                    className="py-2 text-[#ff907e]"
                  >
                    ← Anterior
                  </Link>
                )}
                {cartelera.hayMas && (
                  <Link
                    href={enlaceCartelera(pagina + 1)}
                    className="ml-auto py-2 text-[#ff907e]"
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
};

function FichaTitulo({
  ficha,
  soyAnfitrion,
  rutaResultados,
}: FichaTituloProps) {
  return (
    <main className="min-h-dvh bg-[#151319] px-5 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          href={rutaResultados}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-[#ff907e]"
        >
          ← Volver a la cartelera
        </Link>

        {ficha ? (
          <article className="mt-5 grid gap-6 sm:grid-cols-[12rem_1fr]">
            {ficha.poster && (
              <Image
                src={`https://image.tmdb.org/t/p/w342${ficha.poster}`}
                alt={`Póster de ${ficha.titulo}`}
                width={342}
                height={513}
                unoptimized
                className="w-36 rounded-2xl sm:w-full"
              />
            )}

            <div className={ficha.poster ? undefined : "sm:col-span-2"}>
              <h1 className="text-3xl font-bold tracking-tight">
                {ficha.titulo}
              </h1>

              <p className="mt-4 leading-relaxed text-zinc-300">
                {ficha.sinopsis ?? "No hay una sinopsis disponible."}
              </p>

              <h2 className="mt-6 text-lg font-semibold">Dónde verlo</h2>
              <ul className="mt-2 space-y-2 rounded-xl border border-zinc-700 bg-white/5 p-4 text-sm">
                <li>
                  <strong>Tú:</strong>{" "}
                  {(soyAnfitrion
                    ? ficha.plataformasAnfitrion
                    : ficha.plataformasInvitado
                  )
                    .map((servicio) => servicio.provider_name)
                    .join(", ")}
                </li>
                <li>
                  <strong>Tu pareja:</strong>{" "}
                  {(soyAnfitrion
                    ? ficha.plataformasInvitado
                    : ficha.plataformasAnfitrion
                  )
                    .map((servicio) => servicio.provider_name)
                    .join(", ")}
                </li>
              </ul>

              {ficha.trailerUrl && (
                <a
                  href={ficha.trailerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#ff907e] px-4 text-sm font-semibold text-zinc-950"
                >
                  Ver tráiler en YouTube
                </a>
              )}

              <p className="mt-5 text-xs text-zinc-400">
                Disponibilidad de JustWatch vía TMDB.
              </p>
            </div>
          </article>
        ) : (
          <p role="status" className="mt-5 text-zinc-300">
            {ficha === null
              ? "Este título ya no aparece incluido para los dos."
              : "No pudimos cargar la ficha. Recarga la página para volver a intentar."}
          </p>
        )}
      </div>
    </main>
  );
}
