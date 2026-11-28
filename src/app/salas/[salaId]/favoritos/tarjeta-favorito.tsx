import Image from "next/image";
import Link from "next/link";
import type { Favorito, Participante } from "@/lib/favoritos";
import FormularioFavorito from "./formulario-favorito";

export default function TarjetaFavorito({
  item,
  nombres,
  usuarioId,
  participantes,
}: {
  item: Favorito;
  nombres: Participante[];
  usuarioId: string;
  participantes: string[];
}) {
  const nombreAgrego =
    nombres.find((persona) => persona.user_id === item.added_by)
      ?.display_name ?? "Un participante";
  const miNota = item.room_title_ratings.find(
    (fila) => fila.user_id === usuarioId,
  )?.rating;
  const filtros = new URLSearchParams({ titulo: String(item.tmdb_id) });
  if (item.media_type === "tv") filtros.set("tipo", "series");

  return (
    <article className="min-w-0">
      <Link
        href={`/salas/${item.room_id}/cartelera?${filtros}`}
        prefetch={false}
        className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff4354]"
      >
        <div className="aspect-[2/3] overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 group-hover:border-[#ff4354]">
          {item.poster_path && (
            <Image
              src={`https://image.tmdb.org/t/p/w342${item.poster_path}`}
              alt=""
              width={342}
              height={513}
              unoptimized
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <h3 className="mt-2 break-words text-sm font-bold leading-snug">
          {item.title}
        </h3>
      </Link>
      <p className="mt-1 text-xs text-zinc-400">Agregada por {nombreAgrego}</p>
      {item.watched_at && (
        <div className="mt-3 space-y-1">
          {participantes.map((id) => {
            const nombre =
              nombres.find((persona) => persona.user_id === id)?.display_name ??
              "Tu pareja";
            const nota = item.room_title_ratings.find(
              (fila) => fila.user_id === id,
            )?.rating;
            return (
              <p key={id} className="break-words text-xs text-zinc-300">
                <span className="font-semibold">
                  {id === usuarioId ? "Tú" : nombre}
                </span>
                {" · "}
                {nota ? (
                  <span
                    aria-label={`${nota} de 5 estrellas`}
                    className="whitespace-nowrap text-[#ff6474]"
                  >
                    {"★".repeat(nota)}
                    {"☆".repeat(5 - nota)}
                  </span>
                ) : (
                  "Sin calificar"
                )}
              </p>
            );
          })}
          <FormularioFavorito
            salaId={item.room_id}
            tipo={item.media_type}
            tituloId={item.tmdb_id}
            accion="calificar"
          >
            <div className="flex flex-wrap" aria-label="Tu calificación">
              {[1, 2, 3, 4, 5].map((valor) => (
                <button
                  key={valor}
                  type="submit"
                  name="rating"
                  value={valor}
                  aria-label={`Calificar con ${valor} de 5 estrellas`}
                  aria-pressed={miNota === valor}
                  className={`flex min-h-11 min-w-7 flex-1 items-center justify-center rounded-md text-xl focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50 ${valor <= (miNota ?? 0) ? "text-[#ff4354]" : "text-zinc-500"}`}
                >
                  ★
                </button>
              ))}
            </div>
          </FormularioFavorito>
        </div>
      )}
      <div className="mt-2">
        <FormularioFavorito
          salaId={item.room_id}
          tipo={item.media_type}
          tituloId={item.tmdb_id}
          accion={item.watched_at ? "pendiente" : "visto"}
          tituloNombre={item.title}
          poster={item.poster_path}
          calificacionInicial={miNota}
        >
          {item.watched_at ? "Volver a Por ver" : "Marcar como vista"}
        </FormularioFavorito>
      </div>
      {!item.watched_at && (
        <div className="mt-1">
          <FormularioFavorito
            salaId={item.room_id}
            tipo={item.media_type}
            tituloId={item.tmdb_id}
            accion="quitar"
            className="min-h-11 w-full rounded-lg px-2 text-xs font-semibold text-zinc-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#ff4354]"
          >
            Quitar de la lista
          </FormularioFavorito>
        </div>
      )}
    </article>
  );
}
