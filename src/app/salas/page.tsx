import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { obtenerContextoIdioma } from "@/lib/i18n/server";
import { formatearTextoSalas, obtenerTextosSalas } from "@/lib/i18n/salas";
import { obtenerPlataformas } from "@/lib/tmdb/providers";
import { obtenerInicioCartelera } from "@/lib/supabase/inicio-cartelera";
import Loading from "../loading";
import {
  crearSala,
  entrar,
  guardarPlataformas,
  regresarASeleccion,
} from "./actions";
import EstadoSala from "./estado-sala";
import Invitacion from "./invitacion";
import BotonBorrarSala from "./boton-borrar-sala";
import MenuCuenta from "../components/menu-cuenta";

type Props = {
  searchParams: Promise<{
    sala?: string;
    error?: string;
    editar?: string;
  }>;
};

export default function SalasPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <ContenidoSalas {...props} />
    </Suspense>
  );
}

async function ContenidoSalas({ searchParams }: Props) {
  const { supabase, user, perfil, errorPerfil, idioma } =
    await obtenerContextoIdioma();

  if (!user) redirect("/login");

  if (errorPerfil) throw new Error("No se pudo cargar tu perfil.");
  if (!perfil) redirect("/perfil");

  const t = obtenerTextosSalas(idioma);
  const codigoPais = perfil.country_code === "US" ? "US" : "MX";
  const pais = t.paises[codigoPais];
  const query = await searchParams;

  const { data: rooms, error: roomsError } = await supabase
    .from("rooms")
    .select("id, invite_code, owner_id, guest_id, redirect_room_id")
    .order("created_at", { ascending: false });

  if (roomsError) {
    console.error(
      "Error al consultar rooms:",
      roomsError.code,
      roomsError.message,
    );
    throw new Error("No se pudieron cargar las salas.");
  }

  const room = rooms.find((item) => item.id === query.sala);

  if (room) {
    if (room.redirect_room_id) {
      const editar = query.editar === "1" ? "&editar=1" : "";
      redirect(`/salas?sala=${room.redirect_room_id}${editar}`);
    }

    const { data: preferencias, error: errorPreferencias } = await supabase
      .from("room_preferences")
      .select("user_id, provider_ids, is_ready")
      .eq("room_id", room.id);

    if (errorPreferencias) {
      throw new Error("No se pudieron cargar las selecciones de la sala.");
    }

    const parejaId = user.id === room.owner_id ? room.guest_id : room.owner_id;
    const miSeleccion = preferencias.find((fila) => fila.user_id === user.id);
    const miListo = Boolean(miSeleccion?.is_ready);
    const parejaLista = preferencias.some(
      (fila) => fila.user_id === parejaId && fila.is_ready,
    );

    if (room.guest_id && miListo && parejaLista && !query.error) {
      redirect(`/salas/${room.id}/cartelera`);
    }

    if (room.guest_id && miListo) {
      return (
        <main lang={idioma} className="relative isolate grid min-h-dvh w-full place-items-center overflow-hidden bg-black px-5 py-10 text-white">
          <FondoSalas />
          <EstadoSala salaId={room.id} usuarioId={user.id} />

          <section className="w-full max-w-sm text-center">
            <div
              aria-hidden="true"
              className="mb-7 flex justify-center gap-2.5"
            >
              {[0, 150, 300].map((retraso) => (
                <span
                  key={retraso}
                  className="size-2.5 rounded-full bg-white motion-safe:animate-bounce"
                  style={{ animationDelay: `${retraso}ms` }}
                />
              ))}
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.esperandoPareja}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              {t.esperaListo}
            </p>

            {query.error === "regresar" && (
              <p role="alert" className="mt-4 text-sm text-red-200">
                {t.errorRegresar}
              </p>
            )}

            <form action={regresarASeleccion} className="mt-8">
              <input type="hidden" name="sala" value={room.id} />
              <button
                type="submit"
                className="min-h-14 w-full rounded-[14px] border border-zinc-700 bg-zinc-950 px-5 py-3 font-semibold text-white hover:border-[#ff4354] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff6474]"
              >
                {t.regresarSeleccion}
              </button>
            </form>
          </section>
        </main>
      );
    }
    const plataformas = room.guest_id
      ? await obtenerPlataformas(codigoPais).catch((error: unknown) => {
          console.error("No se pudieron cargar las plataformas:", error);
          return [];
        })
      : [];

    return (
      <main lang={idioma} className="relative isolate min-h-dvh w-full overflow-x-clip bg-black px-5 pt-10 text-white sm:px-8">
        <FondoSalas />

        <div className="mx-auto w-full min-w-0 max-w-md">
          <Link
            href="/salas"
            className="inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-[#ff6474] focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            {t.volverASalas}
          </Link>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
            {room.guest_id ? t.misPlataformas : t.invitaPareja}
          </h1>

          {room.guest_id ? (
            <form action={guardarPlataformas} className="mt-3">
              <EstadoSala salaId={room.id} usuarioId={user.id} />
              <input type="hidden" name="sala" value={room.id} />

              <fieldset className="min-w-0">
                <legend className="sr-only">{t.seleccionaPlataformas}</legend>

                <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">
                  {pais} · {t.marcaServicios}
                </p>

                {plataformas.length > 0 ? (
                  <div className="mt-6 grid grid-cols-2 gap-3 min-[360px]:grid-cols-3">
                    {plataformas.map((plataforma) => (
                      <label
                        key={plataforma.id}
                        className="relative flex min-h-28 min-w-0 cursor-pointer flex-col items-center
                               justify-center gap-2 rounded-2xl border border-zinc-800
                               bg-zinc-950 px-2 pb-3 pt-6 text-center
                               has-checked:border-[#ff4354] has-checked:bg-[#24090e]
                               has-focus-visible:outline-2 has-focus-visible:outline-offset-2
                               has-focus-visible:outline-[#ff6474] motion-safe:transition-colors"
                      >
                        <input
                          type="checkbox"
                          name="plataformas"
                          value={plataforma.id}
                          defaultChecked={
                            miSeleccion?.provider_ids.includes(plataforma.id) ??
                            false
                          }
                          className="peer sr-only"
                        />

                        <span
                          aria-hidden="true"
                          className="absolute right-2 top-2 grid size-5 place-items-center
                                 rounded-full border border-zinc-600 text-xs font-bold
                                 text-transparent peer-checked:border-[#ff4354]
                                 peer-checked:bg-[#ff4354] peer-checked:text-black"
                        >
                          ✓
                        </span>

                        {plataforma.logo && (
                          <Image
                            src={`https://image.tmdb.org/t/p/w92${plataforma.logo}`}
                            alt=""
                            width={44}
                            height={44}
                            unoptimized
                            className="rounded-xl"
                          />
                        )}

                        <span className="w-full break-words text-xs font-semibold leading-snug text-zinc-100">
                          {plataforma.nombre}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p role="status" className="mt-5 text-sm text-zinc-300">
                    {t.errorCargarPlataformas}
                  </p>
                )}

                <p className="my-5 text-xs text-zinc-400">
                  {t.fuentePlataformas}
                </p>
              </fieldset>

              <div className="sticky bottom-0 z-10 space-y-3 border-t border-zinc-800 bg-black/95 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                {query.error === "seleccion" && (
                  <p role="alert" className="text-sm text-red-200">
                    {t.errorSeleccion}
                  </p>
                )}

                {query.error === "guardar" && (
                  <p role="alert" className="text-sm text-red-200">
                    {t.errorGuardar}
                  </p>
                )}

                {parejaLista && (
                  <p role="status" className="text-sm text-zinc-300">
                    {t.parejaLista}
                  </p>
                )}

                {plataformas.length > 0 && (
                  <button
                    type="submit"
                    className="min-h-14 w-full rounded-[14px] border border-[#ef3448]
                           bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-5 py-3
                           font-bold text-white shadow-[0_10px_28px_#e11d3538]
                           focus-visible:outline-2 focus-visible:outline-offset-4
                           focus-visible:outline-white motion-safe:transition-transform
                           motion-safe:active:scale-[0.98]"
                  >
                    {t.listo}
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="pb-10">
              <p className="mt-3 text-sm leading-relaxed text-zinc-300 sm:text-base">
                {t.comparteEnlace}
              </p>

              <Invitacion codigo={room.invite_code} idioma={idioma} />

              <p
                role="status"
                className="mt-5 flex items-center gap-2.5 text-sm text-zinc-300"
              >
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full bg-[#ff4354] motion-safe:animate-pulse"
                />
                {t.esperandoEntrada}
              </p>
            </div>
          )}
        </div>
      </main>
    );
  }

  const invite = (await cookies()).get("cine_invite")?.value;
  const { data: nombres, error: errorNombres } = await supabase.rpc(
    "nombres_de_mis_salas",
  );

  if (errorNombres) {
    console.error(
      "No se pudieron cargar los nombres de las salas:",
      errorNombres.message,
    );
  }

  const titulosPorSala = new Map<string, string>();

  for (const fila of nombres ?? []) {
    const miembros = [fila.owner_name, fila.guest_name]
      .filter(Boolean)
      .join(" & ");
    titulosPorSala.set(
      fila.room_id,
      formatearTextoSalas(t.salaDe, { miembros }),
    );
  }

  const abrirCodigo = Boolean(
    invite || query.error === "codigo" || query.error === "conexion",
  );

  const salasActivas = rooms.filter((item) => item.redirect_room_id === null);
  const salasCreadas = salasActivas.filter((item) => item.owner_id === user.id);
  const pendientes = salasCreadas.filter((item) => item.guest_id === null).length;
  const mensajeLimite =
    salasCreadas.length >= 4
      ? t.limiteSalas
      : pendientes >= 2
        ? t.limitePendientes
        : null;
  const errores: Record<string, string> = {
    codigo: t.codigoInvalido,
    limite_salas: t.limiteSalas,
    limite_pendientes: t.limitePendientes,
  };
  const mensajeError = query.error
    ? errores[query.error] ?? t.errorOperacion
    : null;
  const inicio = await obtenerInicioCartelera(supabase);

  return (
    <main lang={idioma} className="relative isolate min-h-dvh overflow-hidden bg-black px-5 pb-12 pt-10 text-white sm:px-8 sm:pt-14">
      <FondoSalas />

      <div className="mx-auto w-full max-w-md">
        <header>
          <div className="flex items-center justify-between gap-4">
            <Link
              href={inicio}
              aria-label={t.inicio}
              className="rounded-md text-2xl font-extrabold tracking-[-0.07em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff6474]"
            >
              Cine<span className="text-[#ff4354]">Duo</span>
            </Link>

            <MenuCuenta idioma={idioma} />
          </div>

          <h1 className="mt-8 text-4xl font-extrabold tracking-tight sm:text-5xl">
            {t.misSalas}
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-zinc-300 sm:text-base">
            {t.saludo} <strong className="text-white">{perfil.display_name}</strong>.{" "}
            {formatearTextoSalas(t.catalogoPais, { pais })}
          </p>
        </header>

        <form action={crearSala} className="mt-7">
          <button
            type="submit"
            disabled={Boolean(mensajeLimite)}
            aria-describedby={mensajeLimite ? "limite-salas" : undefined}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-[14px] border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-5 py-3 font-bold text-white shadow-[0_10px_28px_#e11d3538] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-not-allowed disabled:border-zinc-800 disabled:bg-none disabled:bg-zinc-900 disabled:text-zinc-500 disabled:shadow-none motion-safe:transition-transform motion-safe:active:scale-[0.98]"
          >
            <span aria-hidden="true" className="text-xl leading-none">
              +
            </span>
            {t.crearSala}
          </button>
          <p className="mt-2 text-center text-xs leading-relaxed text-zinc-500">
            {formatearTextoSalas(t.resumenLimites, {
              total: String(salasCreadas.length),
              pendientes: String(pendientes),
            })}
          </p>
          {mensajeLimite && (
            <p id="limite-salas" role="status" className="mt-3 text-sm leading-relaxed text-zinc-300">
              {mensajeLimite}
            </p>
          )}
        </form>

        <details
          open={abrirCodigo}
          className="group mt-3 rounded-[14px] border border-zinc-800 bg-zinc-950/85"
        >
          <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 rounded-[14px] px-4 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#ff4354] [&::-webkit-details-marker]:hidden">
            {invite ? t.tienesInvitacion : t.entrarConCodigo}
            <span
              aria-hidden="true"
              className="text-lg leading-none text-zinc-400 group-open:rotate-180 motion-safe:transition-transform"
            >
              ⌄
            </span>
          </summary>

          <form action={entrar} className="space-y-3 px-4 pb-4">
            <label
              htmlFor="codigo-sala"
              className="block text-sm text-zinc-300"
            >
              {t.codigoInvitacion}
            </label>
            <input
              id="codigo-sala"
              name="codigo"
              defaultValue={invite ?? ""}
              required
              maxLength={12}
              autoCapitalize="characters"
              spellCheck={false}
              placeholder={t.codigoPlaceholder}
              className="min-h-12 w-full rounded-xl border border-zinc-700 bg-black px-4 font-mono text-base uppercase text-white placeholder:text-zinc-500 focus:border-[#ff4354] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-12 w-full rounded-xl border border-zinc-700 bg-white/5 px-4 font-semibold text-white hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-[#ff4354] active:bg-white/10"
            >
              {t.entrarSala}
            </button>
          </form>
        </details>

        {mensajeError && mensajeError !== mensajeLimite && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-900 bg-red-950/50 p-3 text-sm text-red-200"
          >
            {mensajeError}
          </p>
        )}

        <section aria-label={t.salasGuardadas} className="mt-8">
          {salasActivas.length > 0 ? (
            <ul className="space-y-2.5">
              {salasActivas.map((item) => {
                const nombreSala =
                  titulosPorSala.get(item.id) ??
                  formatearTextoSalas(t.salaCodigo, {
                    codigo: item.invite_code.slice(-4),
                  });
                const puedeBorrar = item.owner_id === user.id && item.guest_id === null;

                return (
                  <li key={item.id}>
                    <div className="flex min-h-18 items-center rounded-2xl border border-zinc-800 bg-zinc-950 hover:border-red-900 hover:bg-[#17080b] motion-safe:transition-colors">
                      <Link
                        href={`/salas?sala=${item.id}`}
                        className="flex min-h-18 min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl px-4 py-3 focus-visible:outline-2 focus-visible:outline-[#ff4354]"
                      >
                        <div className="min-w-0">
                          <p className="break-words font-semibold">{nombreSala}</p>
                          <p className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
                            <span
                              aria-hidden="true"
                              className={`size-1.5 shrink-0 rounded-full ${
                                item.guest_id ? "bg-[#ff4354]" : "bg-zinc-500"
                              }`}
                            />
                            {item.guest_id ? t.parejaEntro : t.esperandoPareja}
                          </p>
                        </div>
                        <span aria-hidden="true" className="text-2xl text-zinc-500">›</span>
                      </Link>
                      {puedeBorrar && (
                        <div className="shrink-0 pr-2">
                          <BotonBorrarSala
                            salaId={item.id}
                            nombreSala={nombreSala}
                            idioma={idioma}
                          />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-zinc-800 px-4 py-6 text-center text-sm text-zinc-400">
              {t.sinSalas}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

function FondoSalas() {
  return (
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
            "radial-gradient(circle at 93% 51%, #fff8 1px, transparent 2px)",
          ].join(", "),
          animationDuration: "7s",
        }}
      />
    </div>
  );
}
