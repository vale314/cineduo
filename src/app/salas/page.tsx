import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSupabase } from "@/lib/supabase/server";
import { obtenerPeliculasCompartidas } from "@/lib/tmdb/cartelera";
import { obtenerPlataformas } from "@/lib/tmdb/providers";
import Loading from "../loading";
import { crearSala, entrar, guardarPlataformas } from "./actions";
import EstadoSala from "./estado-sala";
import Invitacion from "./invitacion";

type Props = {
  searchParams: Promise<{
    sala?: string;
    error?: string;
    pagina?: string;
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
  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: perfil, error: errorPerfil } = await supabase
    .from("profiles")
    .select("display_name, country_code")
    .eq("id", user.id)
    .maybeSingle();

  if (errorPerfil) throw new Error("No se pudo cargar tu perfil.");
  if (!perfil) redirect("/perfil");

  const codigoPais = perfil.country_code === "US" ? "US" : "MX";
  const pais = codigoPais === "MX" ? "México" : "Estados Unidos";
  const query = await searchParams;

  const { data: rooms, error: roomsError } = await supabase
    .from("rooms")
    .select("id, invite_code, owner_id, guest_id")
    .order("created_at", { ascending: false });

  if (roomsError) throw new Error("No se pudieron cargar las salas.");

  const room = rooms.find((item) => item.id === query.sala);

  if (room) {
    const plataformas = room.guest_id
      ? await obtenerPlataformas(codigoPais).catch((error: unknown) => {
          console.error("No se pudieron cargar las plataformas:", error);
          return [];
        })
      : [];

    const { data: preferencias, error: errorPreferencias } = await supabase
      .from("room_preferences")
      .select("user_id, country_code, provider_ids")
      .eq("room_id", room.id);

    if (errorPreferencias) {
      throw new Error("No se pudieron cargar las selecciones de la sala.");
    }

    const anfitrion = preferencias.find(
      (fila) => fila.user_id === room.owner_id,
    );
    const invitado = preferencias.find(
      (fila) => fila.user_id === room.guest_id,
    );
    const soyAnfitrion = user.id === room.owner_id;
    const miSeleccion = soyAnfitrion ? anfitrion : invitado;
    const parejaLista = Boolean(soyAnfitrion ? invitado : anfitrion);

    const paginaSolicitada = Number(query.pagina ?? 1);
    const pagina =
      Number.isInteger(paginaSolicitada) &&
      paginaSolicitada >= 1 &&
      paginaSolicitada <= 500
        ? paginaSolicitada
        : 1;

    const cartelera =
      anfitrion && invitado
        ? await obtenerPeliculasCompartidas(anfitrion, invitado, pagina).catch(
            (error: unknown) => {
              console.error("No se pudo cargar la cartelera:", error);
              return null;
            },
          )
        : undefined;

    return (
      <main className="min-h-dvh bg-[#151319] px-5 py-10 text-white">
        <div className="mx-auto w-full max-w-md">
          <Link href="/salas" className="text-[#ff907e]">
            ← Mis salas
          </Link>

          <h1 className="mt-6 text-3xl font-bold">
            Sala {room.invite_code.slice(-4)}
          </h1>

          {cartelera !== undefined && (
            <section aria-labelledby="cartelera-titulo" className="mt-8">
              <h2 id="cartelera-titulo" className="text-2xl font-bold">
                Películas para los dos
              </h2>

              {cartelera === null ? (
                <p role="alert" className="mt-3 text-sm text-red-300">
                  No pudimos cargar la cartelera. Recarga la página para volver
                  a intentar.
                </p>
              ) : (
                <>
                  {cartelera.peliculas.length === 0 && (
                    <p className="mt-3 text-sm text-zinc-300">
                      {cartelera.hayMas
                        ? "Esta página no tiene coincidencias. Prueba la siguiente."
                        : "No encontramos coincidencias en esta página."}
                    </p>
                  )}

                  {cartelera.peliculas.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 gap-4">
                      {cartelera.peliculas.map((pelicula) => {
                        const misServicios = soyAnfitrion
                          ? pelicula.plataformasAnfitrion
                          : pelicula.plataformasInvitado;

                        const serviciosPareja = soyAnfitrion
                          ? pelicula.plataformasInvitado
                          : pelicula.plataformasAnfitrion;

                        return (
                          <article key={pelicula.id} className="min-w-0">
                            {pelicula.poster ? (
                              <Image
                                src={`https://image.tmdb.org/t/p/w342${pelicula.poster}`}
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

                            <h3 className="mt-2 font-semibold">
                              {pelicula.titulo}
                            </h3>
                            <p className="mt-1 text-xs text-zinc-300">
                              <strong>Tú:</strong>{" "}
                              {misServicios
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
                      className="mt-5 flex gap-4"
                    >
                      {pagina > 1 && (
                        <Link
                          href={`/salas?sala=${room.id}&pagina=${pagina - 1}`}
                          className="py-2 text-[#ff907e]"
                        >
                          ← Anterior
                        </Link>
                      )}

                      {cartelera.hayMas && (
                        <Link
                          href={`/salas?sala=${room.id}&pagina=${pagina + 1}`}
                          className="ml-auto py-2 text-[#ff907e]"
                        >
                          Siguiente →
                        </Link>
                      )}
                    </nav>
                  )}

                  <p className="mt-3 text-xs text-zinc-400">
                    Disponibilidad de JustWatch vía TMDB.
                  </p>
                </>
              )}
            </section>
          )}

          {room.guest_id ? (
            <form action={guardarPlataformas}>
              <EstadoSala salaId={room.id} usuarioId={user.id} />
              <input type="hidden" name="sala" value={room.id} />

              <fieldset className="mt-8">
                <legend className="text-xl font-semibold">
                  Mis plataformas
                </legend>
                <p className="mt-1 text-sm text-zinc-300">
                  {pais} · Marca los servicios que tienes.
                </p>

                {plataformas.length > 0 ? (
                  <div className="mt-4 grid grid-cols-2 gap-3 min-[360px]:grid-cols-3">
                    {plataformas.map((plataforma) => (
                      <label
                        key={plataforma.id}
                        className="relative flex min-h-28 cursor-pointer flex-col items-center
                                   justify-center gap-2 rounded-2xl border border-zinc-700
                                   bg-white/5 px-2 py-4 text-center
                                   has-checked:border-[#ff907e] has-checked:bg-[#ff907e]/10
                                   has-focus-visible:ring-2 has-focus-visible:ring-[#ff907e]"
                      >
                        <input
                          type="checkbox"
                          name="plataformas"
                          value={plataforma.id}
                          defaultChecked={
                            miSeleccion?.provider_ids.includes(plataforma.id) ??
                            false
                          }
                          className="absolute right-2 top-2 size-4 accent-[#ff907e]"
                        />

                        {plataforma.logo && (
                          <Image
                            src={`https://image.tmdb.org/t/p/w92${plataforma.logo}`}
                            alt=""
                            width={44}
                            height={44}
                            unoptimized
                            className="rounded-lg"
                          />
                        )}

                        <span className="break-words text-xs font-medium">
                          {plataforma.nombre}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p role="status" className="mt-4 text-sm text-zinc-300">
                    No pudimos cargar las plataformas. Recarga la página para
                    volver a intentar.
                  </p>
                )}

                <p className="mt-5 text-xs text-zinc-400">
                  Datos de plataformas de JustWatch vía TMDB.
                </p>
              </fieldset>

              {query.error === "seleccion" && (
                <p role="alert" className="mt-4 text-sm text-red-300">
                  Marca al menos una plataforma disponible en tu país.
                </p>
              )}

              {query.error === "guardar" && (
                <p role="alert" className="mt-4 text-sm text-red-300">
                  No pudimos guardar tus plataformas. Inténtalo otra vez.
                </p>
              )}

              {plataformas.length > 0 && (
                <button
                  type="submit"
                  className="mt-5 w-full rounded-xl bg-[#ff907e] py-4 font-semibold text-zinc-950"
                >
                  {miSeleccion ? "Actualizar selección" : "Listo"}
                </button>
              )}

              <p role="status" className="mt-4 text-sm text-zinc-300">
                {miSeleccion && parejaLista
                  ? "Los dos están listos."
                  : miSeleccion
                    ? "Tu selección se guardó. Esperando a tu pareja…"
                    : parejaLista
                      ? "Tu pareja ya está lista. Faltas tú."
                      : "Cada persona debe guardar su selección."}
              </p>
            </form>
          ) : (
            <>
              <p className="mt-4">Esperando a tu pareja…</p>
              <Invitacion codigo={room.invite_code} />
            </>
          )}
        </div>
      </main>
    );
  }

  const invite = (await cookies()).get("cine_invite")?.value;

  return (
    <main className="min-h-dvh bg-[#151319] px-6 py-16 text-white">
      <div className="mx-auto max-w-sm">
        <p className="font-semibold text-[#ff907e]">CineDuo</p>
        <h1 className="mt-6 text-4xl font-bold">Mis salas</h1>
        <p className="mt-3 text-zinc-300">
          Hola, {perfil.display_name}. Tu catálogo es el de {pais}.
        </p>

        <form action={crearSala} className="mt-8">
          <button className="w-full rounded-xl bg-[#ff907e] py-4 font-semibold text-black">
            Crear sala
          </button>
        </form>

        <form action={entrar} className="my-6 space-y-3">
          <label className="block">
            {invite ? "Tienes una invitación" : "Código de invitación"}
            <input
              name="codigo"
              defaultValue={invite ?? ""}
              required
              maxLength={12}
              className="mt-2 w-full rounded-xl border border-zinc-600 px-4 py-3 font-mono uppercase"
              placeholder="12 caracteres"
              autoCapitalize="characters"
            />
          </label>
          <button className="w-full rounded-xl border border-zinc-500 py-3">
            Entrar con código
          </button>
        </form>

        {query.error && (
          <p role="alert" className="mb-4 text-red-300">
            {query.error === "codigo"
              ? "Código inválido o sala completa."
              : "No se pudo completar la operación. Intenta otra vez."}
          </p>
        )}

        {rooms.length === 0 && (
          <p className="text-zinc-400">Todavía no tienes salas.</p>
        )}

        {rooms.map((item) => (
          <Link
            key={item.id}
            href={`/salas?sala=${item.id}`}
            className="mb-3 block rounded-xl border border-zinc-700 p-4"
          >
            Sala {item.invite_code.slice(-4)} ·{" "}
            {item.guest_id ? "2 de 2" : "Esperando a tu pareja"}
          </Link>
        ))}
      </div>
    </main>
  );
}
