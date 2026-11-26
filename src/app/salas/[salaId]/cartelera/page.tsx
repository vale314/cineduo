import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSupabase } from "@/lib/supabase/server";
import { obtenerPeliculasCompartidas } from "@/lib/tmdb/cartelera";
import Loading from "../../../loading";

type Props = {
  params: Promise<{ salaId: string }>;
  searchParams: Promise<{ pagina?: string }>;
};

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
  const { pagina: paginaParam } = await searchParams;
  const paginaSolicitada = Number(paginaParam ?? 1);
  const pagina =
    Number.isInteger(paginaSolicitada) &&
    paginaSolicitada >= 1 &&
    paginaSolicitada <= 500
      ? paginaSolicitada
      : 1;

  const cartelera = await obtenerPeliculasCompartidas(
    anfitrion,
    invitado,
    pagina,
  ).catch((error: unknown) => {
    console.error("No se pudo cargar la cartelera:", error);
    return null;
  });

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
          Películas para los dos
        </h1>

        {cartelera === null ? (
          <p role="alert" className="mt-5 text-sm text-red-300">
            No pudimos cargar la cartelera. Recarga la página para intentarlo
            otra vez.
          </p>
        ) : (
          <>
            {cartelera.peliculas.length === 0 && (
              <p className="mt-5 text-sm text-zinc-300">
                {cartelera.hayMas
                  ? "Esta página no tiene coincidencias. Prueba la siguiente."
                  : "No encontramos coincidencias en esta página."}
              </p>
            )}

            <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
              {cartelera.peliculas.map((pelicula) => {
                const servicios = soyAnfitrion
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

                    <h2 className="mt-2 font-semibold">{pelicula.titulo}</h2>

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

            {(pagina > 1 || cartelera.hayMas) && (
              <nav
                aria-label="Páginas de la cartelera"
                className="mt-6 flex gap-4"
              >
                {pagina > 1 && (
                  <Link
                    href={`${rutaCartelera}?pagina=${pagina - 1}`}
                    className="py-2 text-[#ff907e]"
                  >
                    ← Anterior
                  </Link>
                )}
                {cartelera.hayMas && (
                  <Link
                    href={`${rutaCartelera}?pagina=${pagina + 1}`}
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
