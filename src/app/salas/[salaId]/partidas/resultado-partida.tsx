"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { resultadoPartida, type Partida } from "@/lib/partidas/tipos";
import type { RetoSala } from "@/lib/retos";
import {
  obtenerDisponibilidadFinal,
  type DisponibilidadFinal,
} from "./actions";

export default function ResultadoPartida({
  partida,
  reto,
  usuarioId,
  pendiente,
  continuar,
}: {
  partida: Partida;
  reto: RetoSala;
  usuarioId: string;
  pendiente: boolean;
  continuar: (destino: string) => Promise<void>;
}) {
  const resultado = resultadoPartida(partida);
  const [servicios, setServicios] = useState<DisponibilidadFinal | null>(null);
  const peliculaElegida =
    resultado?.tipo === "victoria" && resultado.ganadorId === reto.sender_id;
  const gane =
    resultado?.tipo === "victoria" && resultado.ganadorId === usuarioId;
  const cancelada = resultado?.tipo === "cancelada";
  const rutaCartelera = `/salas/${reto.room_id}/cartelera`;
  const filtros = new URLSearchParams({ titulo: String(reto.tmdb_id) });
  if (reto.media_type === "tv") filtros.set("tipo", "series");

  useEffect(() => {
    if (!peliculaElegida) return;
    let activo = true;
    void obtenerDisponibilidadFinal(reto.id)
      .then((dato) => {
        if (activo) setServicios(dato);
      })
      .catch(() => {
        if (activo)
          setServicios({
            tu: [],
            pareja: [],
            mensaje: "Revisa las plataformas en la ficha.",
          });
      });
    return () => {
      activo = false;
    };
  }, [peliculaElegida, reto.id]);

  return (
    <section
      aria-label="Resultado de la partida"
      className="relative mt-5 overflow-hidden rounded-2xl px-2 pb-1 pt-3"
      style={{ animation: "cineduoResultadoEntrar 220ms ease-out both" }}
    >
      <style>{`
        @keyframes cineduoResultadoEntrar { from { opacity:0; transform:translateY(8px) scale(.97); } to { opacity:1; transform:none; } }
        @keyframes cineduoConfeti { from { transform:translateY(-30px) rotate(0); opacity:1; } to { transform:translateY(230px) rotate(250deg); opacity:0; } }
        @media(prefers-reduced-motion:reduce) { [data-confeti] { display:none; } section[aria-label="Resultado de la partida"] { animation:none!important; } }
      `}</style>
      {(gane || peliculaElegida) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={i}
              data-confeti
              style={{
                position: "absolute",
                left: `${(i * 37) % 100}%`,
                top: -10,
                width: 5,
                height: 10,
                borderRadius: 2,
                background: i % 2 ? "white" : "#ff4354",
                opacity: 0,
                animation: `cineduoConfeti 1400ms ${i * 35}ms ease-out both`,
              }}
            />
          ))}
        </div>
      )}
      <div aria-hidden="true" className="relative mb-2 text-4xl">
        {cancelada ? "✦" : gane ? "🏆" : "🎬"}
      </div>
      <h3
        className="relative text-3xl font-extrabold text-white"
        aria-live="polite"
      >
        {cancelada
          ? "Reto cancelado"
          : resultado?.tipo === "empate"
            ? "Empate"
            : gane
              ? "¡Ganaste!"
              : "Perdiste"}
      </h3>
      {peliculaElegida ? (
        <div
          className="relative mt-5"
          style={{
            animation: "cineduoResultadoEntrar 250ms 350ms ease-out both",
          }}
        >
          <p className="text-lg font-bold text-white">
            ¡Ya tenemos {reto.media_type === "tv" ? "serie" : "peli"} para esta
            noche!
          </p>
          <p className="mt-1 text-sm text-zinc-300">Disfrútenla juntos 🍿</p>
          {reto.poster_path && (
            <Image
              src={`https://image.tmdb.org/t/p/w342${reto.poster_path}`}
              alt={`Póster de ${reto.title}`}
              width={342}
              height={513}
              unoptimized
              className="mx-auto mt-4 aspect-[2/3] w-24 rounded-xl border border-white/15 object-cover"
            />
          )}
          <p className="mt-3 font-bold text-white">{reto.title}</p>
          <div
            className="mt-4 rounded-xl border border-zinc-800 bg-white/5 p-3 text-left text-sm text-zinc-300"
            aria-live="polite"
          >
            {!servicios ? (
              <p>Consultando dónde verla…</p>
            ) : servicios.mensaje ? (
              <p>{servicios.mensaje}</p>
            ) : (
              <>
                <p>
                  <strong className="text-white">Tú:</strong>{" "}
                  {servicios.tu.join(", ")}
                </p>
                <p className="mt-2">
                  <strong className="text-white">Tu pareja:</strong>{" "}
                  {servicios.pareja.join(", ")}
                </p>
              </>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-4 text-base text-white">
          Sigan buscando la peli juntos 🍿
        </p>
      )}
      <button
        type="button"
        disabled={pendiente}
        onClick={() => {
          void continuar(
            peliculaElegida ? `${rutaCartelera}?${filtros}` : rutaCartelera,
          );
        }}
        className="relative mt-6 min-h-12 w-full rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-4 font-bold text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {pendiente
          ? "Un momento…"
          : peliculaElegida
            ? "Ver ficha"
            : "Seguir buscando"}
      </button>
    </section>
  );
}
