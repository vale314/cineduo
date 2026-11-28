import Link from "next/link";
import {
  COLUMNAS_FAVORITOS,
  contextoFavoritos,
  nombresFavoritos,
  type Favorito,
} from "@/lib/favoritos";
import FormularioFavorito from "./formulario-favorito";

export default async function AccionesTitulo({
  salaId,
  tipo,
  tituloId,
}: {
  salaId: string;
  tipo: "movie" | "tv";
  tituloId: number;
}) {
  const { supabase, user } = await contextoFavoritos(salaId);
  const [{ data, error }, nombres] = await Promise.all([
    supabase
      .from("room_titles")
      .select(COLUMNAS_FAVORITOS)
      .eq("room_id", salaId)
      .eq("media_type", tipo)
      .eq("tmdb_id", tituloId)
      .maybeSingle(),
    nombresFavoritos(salaId, supabase),
  ]);
  if (error)
    throw new Error("No se pudo cargar el estado del título en favoritos.");
  const guardado = data as Favorito | null;
  const nombre =
    nombres.find((persona) => persona.user_id === guardado?.added_by)
      ?.display_name ?? "Un participante";
  const calificacion = guardado?.room_title_ratings.find(
    (fila) => fila.user_id === user.id,
  )?.rating;

  return (
    <div className="mt-5 space-y-3 text-left">
      <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
        {(!guardado || !guardado.watched_at) && (
          <FormularioFavorito
            salaId={salaId}
            tipo={tipo}
            tituloId={tituloId}
            accion={guardado ? "quitar" : "agregar"}
          >
            <span aria-hidden="true" className="text-lg text-[#ff4354]">
              {guardado ? "♥" : "♡"}
            </span>
            {guardado ? "Quitar de Por ver" : "Agregar a favoritos"}
          </FormularioFavorito>
        )}
        {guardado && (
          <FormularioFavorito
            salaId={salaId}
            tipo={tipo}
            tituloId={tituloId}
            accion={guardado.watched_at ? "pendiente" : "visto"}
            tituloNombre={guardado.title}
            poster={guardado.poster_path}
            calificacionInicial={calificacion}
          >
            {guardado.watched_at ? "Regresar a Por ver" : "Marcar como vista"}
          </FormularioFavorito>
        )}
        <Link
          href={`/salas/${salaId}/favoritos`}
          className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[#ff6474]"
        >
          Ver favoritos
        </Link>
      </div>
      {guardado && (
        <p className="text-center text-xs text-zinc-400 sm:text-left">
          Agregada por {nombre}
        </p>
      )}
      {guardado?.watched_at && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
          <p className="mb-2 text-sm font-semibold">Tu calificación</p>
          <FormularioFavorito
            salaId={salaId}
            tipo={tipo}
            tituloId={tituloId}
            accion="calificar"
          >
            <div className="flex flex-wrap gap-1">
              {[1, 2, 3, 4, 5].map((valor) => (
                <button
                  key={valor}
                  type="submit"
                  name="rating"
                  value={valor}
                  aria-label={`Calificar con ${valor} de 5 estrellas`}
                  aria-pressed={calificacion === valor}
                  className={`flex size-11 items-center justify-center rounded-lg text-2xl focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50 ${valor <= (calificacion ?? 0) ? "text-[#ff4354]" : "text-zinc-500"}`}
                >
                  ★
                </button>
              ))}
            </div>
          </FormularioFavorito>
        </div>
      )}
    </div>
  );
}
