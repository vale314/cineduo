"use client";

import { useEffect, useState } from "react";
import type { RetoSala } from "@/lib/retos";
import { MODULOS_JUEGO } from "./registro";
import { usePartida } from "./use-partida";
import ResultadoPartida from "./resultado-partida";

function CuentaRegresiva({
  inicio,
  desfase,
}: {
  inicio: string;
  desfase: number;
}) {
  const [cuenta, setCuenta] = useState(3);
  useEffect(() => {
    const actualizar = () =>
      setCuenta(
        Math.max(
          0,
          Math.ceil((Date.parse(inicio) - Date.now() - desfase) / 1000),
        ),
      );
    actualizar();
    const timer = setInterval(actualizar, 100);
    return () => clearInterval(timer);
  }, [inicio, desfase]);
  return (
    <div role="status" className="py-9">
      <p className="mb-4 text-sm text-zinc-300">Prepárense…</p>
      <p className="text-6xl font-extrabold text-[#ff4354]">
        {cuenta || "¡Vamos!"}
      </p>
    </div>
  );
}

export default function ControladorPartida({
  reto,
  usuarioId,
  desfaseServidor,
  onFinalizar,
}: {
  reto: RetoSala;
  usuarioId: string;
  desfaseServidor: number;
  onFinalizar: (destino: string) => void;
}) {
  const { partida, pendiente, error, conectado, desfase, actuar, sincronizar } =
    usePartida(reto.id, reto.room_id, desfaseServidor);
  const modulo = MODULOS_JUEGO[partida?.game_key ?? reto.selected_game ?? ""];
  const terminada =
    partida?.status === "finished" || partida?.status === "cancelled";
  const miListo =
    usuarioId === reto.sender_id
      ? partida?.sender_ready
      : partida?.recipient_ready;
  const puntos = partida && modulo?.puntuaciones?.(partida.state);
  const ronda = partida && modulo?.ronda?.(partida.state);
  const Pantalla = modulo?.Pantalla;

  async function continuar(destino: string) {
    if (await actuar("ack")) {
      onFinalizar(destino);
    }
  }

  return (
    <div
      data-reto-partida={reto.id}
      data-partida={partida?.id}
      data-estado-partida={partida?.status}
      className="mt-5"
    >
      {partida && puntos && (
        <div className="mb-4 grid grid-cols-2 gap-2" aria-label="Marcador">
          {[
            [reto.sender_id, reto.sender_name],
            [reto.recipient_id, reto.recipient_name],
          ].map(([id, nombre]) => (
            <div
              key={id}
              className="min-w-0 rounded-xl border border-zinc-800 bg-white/5 px-2 py-3"
            >
              <p className="truncate text-xs text-zinc-300">
                {id === usuarioId ? "Tú" : nombre}
              </p>
              <p
                data-puntos={id}
                className="mt-1 text-2xl font-extrabold text-white"
              >
                {puntos[id] ?? 0}
              </p>
            </div>
          ))}
        </div>
      )}

      {!partida ? (
        <p role="status" className="py-7 text-sm text-zinc-300">
          Preparando la partida…
        </p>
      ) : terminada ? (
        <ResultadoPartida
          partida={partida}
          reto={reto}
          usuarioId={usuarioId}
          pendiente={pendiente}
          continuar={continuar}
        />
      ) : !modulo || !modulo.validar(partida.state) ? (
        <p role="alert" className="py-5 text-sm text-red-200">
          No pudimos mostrar este tablero. Vuelve a conectar.
        </p>
      ) : (
        <>
          {ronda !== null && ronda !== undefined && ronda > 1 && (
            <p className="mb-3 text-sm font-bold text-[#ff6474]">
              Desempate · Tres parejas más
            </p>
          )}
          {partida.status === "preparing" ? (
            <div className="py-3">
              <p className="text-sm leading-relaxed text-zinc-300">
                {modulo.instrucciones}
              </p>
              <p className="mt-4 text-sm text-white">
                {miListo
                  ? "Listo. Esperando a tu pareja…"
                  : "¿Preparado para jugar?"}
              </p>
              <button
                type="button"
                disabled={pendiente || miListo || !conectado}
                onClick={() => {
                  void actuar("ready");
                }}
                className="mt-5 min-h-12 w-full rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-4 font-bold text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-white"
              >
                {miListo
                  ? "Estoy listo ✓"
                  : pendiente
                    ? "Un momento…"
                    : "Estoy listo"}
              </button>
            </div>
          ) : partida.status === "countdown" && partida.starts_at ? (
            <CuentaRegresiva inicio={partida.starts_at} desfase={desfase} />
          ) : (
            Pantalla && (
              <Pantalla
                estado={partida.state}
                usuarioId={usuarioId}
                bloqueado={pendiente || !conectado}
                enviar={async (movimiento) => {
                  await actuar("move", movimiento);
                }}
              />
            )
          )}
        </>
      )}
      {!terminada && (
        <button
          type="button"
          disabled={pendiente}
          onClick={() => {
            void actuar("cancel");
          }}
          className="mt-5 min-h-11 w-full rounded-xl border border-zinc-700 px-4 text-sm font-semibold text-zinc-300 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-white"
        >
          Cancelar reto
        </button>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-200">
          {error}
        </p>
      )}
      {(!conectado || !partida) && (
        <button
          type="button"
          onClick={() => {
            void sincronizar();
          }}
          className="mt-3 min-h-10 px-3 text-sm font-semibold text-[#ff6474]"
        >
          Volver a conectar
        </button>
      )}
    </div>
  );
}
