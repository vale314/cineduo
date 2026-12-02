import Image from "next/image";
import type { Idioma } from "@/lib/i18n/config";
import {
  obtenerTextosFavoritos,
  formatearTextoFavoritos,
} from "@/lib/i18n/favoritos";

import Link from "next/link";
import type { Favorito, Participante } from "@/lib/favoritos";
import { obtenerTituloParaLista } from "@/lib/tmdb/cartelera";
import FormularioFavorito from "./formulario-favorito";

export default async function TarjetaFavorito({
  item,
  nombres,
  usuarioId,
  participantes,
  idioma = "es",
}: {
  item: Favorito;
  nombres: Participante[];
  usuarioId: string;
  participantes: string[];
  idioma?: Idioma;
}) {
  const t = obtenerTextosFavoritos(idioma);
  const localizada = await obtenerTituloParaLista(item.media_type, item.tmdb_id, idioma)
    .catch(() => null);
  const titulo = localizada?.titulo || item.title;
  const poster = localizada?.poster ?? item.poster_path;
  const nombreAgrego =
    nombres.find((persona) => persona.user_id === item.added_by)
      ?.display_name ?? t.participante;
  const miNota = item.room_title_ratings.find(
    (fila) => fila.user_id === usuarioId,
  )?.rating;
  const filtros = new URLSearchParams({ titulo: String(item.tmdb_id) });
  if (item.media_type === "tv") filtros.set("tipo", "series");

  return (
    <article lang={idioma} className="min-w-0">
      <Link
        href={`/salas/${item.room_id}/cartelera?${filtros}`}
        prefetch={false}
        className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff4354]"
      >
        <div className="aspect-[2/3] overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 group-hover:border-[#ff4354]">
          {poster && (
            <Image
              src={`https://image.tmdb.org/t/p/w342${poster}`}
              alt=""
              width={342}
              height={513}
              unoptimized
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <h3 className="mt-2 break-words text-sm font-bold leading-snug">
          {titulo}
        </h3>
      </Link>
      <p className="mt-1 text-xs text-zinc-400">{formatearTextoFavoritos(t.agregadaPor, { nombre: nombreAgrego })}</p>
      {item.watched_at && (
        <div className="mt-3 space-y-1">
          {participantes.map((id) => {
            const nombre =
              nombres.find((persona) => persona.user_id === id)?.display_name ??
              t.nombrePareja;
            const nota = item.room_title_ratings.find(
              (fila) => fila.user_id === id,
            )?.rating;
            return (
              <p key={id} className="break-words text-xs text-zinc-300">
                <span className="font-semibold">
                  {id === usuarioId ? t.tu : nombre}
                </span>
                {" · "}
                {nota ? (
                  <span
                    aria-label={formatearTextoFavoritos(t.estrellas, { numero: nota })}
                    className="whitespace-nowrap text-[#ff6474]"
                  >
                    {"★".repeat(nota)}
                    {"☆".repeat(5 - nota)}
                  </span>
                ) : (
                  t.sinCalificar
                )}
              </p>
            );
          })}
          <FormularioFavorito
            idioma={idioma}
            salaId={item.room_id}
            tipo={item.media_type}
            tituloId={item.tmdb_id}
            accion="calificar"
          >
            <div className="flex flex-wrap" aria-label={t.tuCalificacion}>
              {[1, 2, 3, 4, 5].map((valor) => (
                <button
                  key={valor}
                  type="submit"
                  name="rating"
                  value={valor}
                  aria-label={formatearTextoFavoritos(t.calificarEstrellas, { numero: valor })}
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
          idioma={idioma}
          salaId={item.room_id}
          tipo={item.media_type}
          tituloId={item.tmdb_id}
          accion={item.watched_at ? "pendiente" : "visto"}
          tituloNombre={titulo}
          poster={poster}
          calificacionInicial={miNota}
        >
          {item.watched_at ? t.volverPorVer : t.marcarVista}
        </FormularioFavorito>
      </div>
      {!item.watched_at && (
        <div className="mt-1">
          <FormularioFavorito
            idioma={idioma}
            salaId={item.room_id}
            tipo={item.media_type}
            tituloId={item.tmdb_id}
            accion="quitar"
            className="min-h-11 w-full rounded-lg px-2 text-xs font-semibold text-zinc-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#ff4354]"
          >
            {t.quitarLista}
          </FormularioFavorito>
        </div>
      )}
    </article>
  );
}
