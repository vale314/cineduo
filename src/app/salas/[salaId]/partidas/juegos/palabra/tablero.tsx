"use client";

import { useEffect, useId, useState } from "react";
import type { PropsJuego } from "@/lib/partidas/tipos";
import { LETRAS_PALABRA, normalizarPalabra, type EstadoPalabra } from "./tipos";

export default function TableroPalabra({
  estado,
  usuarioId,
  bloqueado,
  enviar,
}: PropsJuego<EstadoPalabra>) {
  const [respuesta, setRespuesta] = useState("");
  const campo = useId();
  const miTurno = estado.turn_user_id === usuarioId;
  const pausa = Boolean(estado.advance_at);
  const deshabilitado = bloqueado || !miTurno || pausa;
  const ultimo = estado.history.at(-1);
  const normalizada = normalizarPalabra(respuesta);
  const palabras: (string | null)[][] = [[]];
  for (const letra of estado.mask) {
    if (letra === " ") palabras.push([]);
    else palabras[palabras.length - 1].push(letra);
  }
  const descubiertas = normalizarPalabra(
    estado.mask.map((l) => l ?? "").join(""),
  );

  useEffect(() => {
    setRespuesta("");
  }, [estado.round]);
  const ultimaPersona = ultimo?.user_id;
  const ultimoTipo = ultimo?.kind;
  const ultimoIntento = `${estado.round}:${estado.history.length}:${ultimo?.user_id}:${ultimo?.kind}:${ultimo?.guess}`;
  useEffect(() => {
    if (ultimaPersona === usuarioId && ultimoTipo === "word") setRespuesta("");
  }, [ultimoIntento, ultimaPersona, ultimoTipo, usuarioId]);

  return (
    <section aria-label="Tablero de Adivina la palabra" className="mt-4">
      <style>{`
      .cineduo-letra-palabra { display:grid; place-items:center; width:clamp(14px,4.2vw,24px); min-height:32px; border-bottom:2px solid #ff4354; color:white; font-size:clamp(13px,4.4vw,20px); font-weight:800; }
      .cineduo-tecla-palabra { min-height:40px; border:1px solid #414147; border-radius:8px; background:#161616; color:white; font-size:14px; font-weight:700; cursor:pointer; -webkit-tap-highlight-color:transparent; }
      .cineduo-tecla-palabra:focus-visible { outline:2px solid white; outline-offset:2px; }
      .cineduo-tecla-palabra:disabled { cursor:default; }
      .cineduo-tecla-palabra[data-usada="true"] { color:#77777f; background:#101010; border-color:#27272a; }
      .cineduo-tecla-palabra[data-acierto="true"] { color:#ff8c9b; background:#3c101a; border-color:#ff4354; }
      .cineduo-tecla-palabra:not(:disabled):active { background:#54121f; }
    `}</style>
      <div className="rounded-xl border border-zinc-800 bg-white/5 px-3 py-3 text-left">
        <p className="text-xs font-semibold text-[#ff6474]">
          {estado.category}
        </p>
        <p
          data-pista-palabra
          className="mt-1 text-sm leading-relaxed text-white"
        >
          {estado.clue}
        </p>
      </div>

      <div
        role="group"
        aria-label={`Palabra: ${estado.mask.map((l) => l ?? "guion").join(" ")}`}
        data-palabra-mascara={estado.mask.map((l) => l ?? "_").join("")}
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          columnGap: 12,
          rowGap: 10,
          margin: "18px 0",
        }}
      >
        {palabras.map((letras, palabra) => (
          <span
            key={palabra}
            aria-hidden="true"
            style={{ display: "flex", gap: 3 }}
          >
            {letras.map((letra, indice) => (
              <span key={indice} className="cineduo-letra-palabra">
                {letra ?? ""}
              </span>
            ))}
          </span>
        ))}
      </div>

      <p
        role="status"
        className="mb-3 min-h-6 text-sm font-semibold text-white"
      >
        {pausa
          ? estado.round_winner_id === usuarioId
            ? "¡Punto para ti!"
            : "Tu pareja acertó la palabra"
          : miTurno
            ? "Tu turno · Elige una letra o adivina"
            : "Tu pareja está pensando…"}
      </p>

      {pausa ? (
        <p className="py-3 text-sm text-zinc-300">
          La respuesta era{" "}
          <strong className="text-white">{estado.solution}</strong>
        </p>
      ) : (
        <>
          <div
            aria-label="Letras disponibles"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7,minmax(0,1fr))",
              gap: 5,
            }}
          >
            {LETRAS_PALABRA.map((letra) => {
              const usada = estado.letters.includes(letra);
              return (
                <button
                  key={letra}
                  type="button"
                  className="cineduo-tecla-palabra"
                  data-letra={letra}
                  data-usada={usada}
                  data-acierto={usada && descubiertas.includes(letra)}
                  aria-label={`Adivinar la letra ${letra}`}
                  disabled={deshabilitado || usada}
                  onClick={() => {
                    void enviar({ accion: "letter", datos: { letter: letra } });
                  }}
                >
                  {letra}
                </button>
              );
            })}
          </div>
          <form
            className="mt-5 text-left"
            onSubmit={(evento) => {
              evento.preventDefault();
              if (
                !deshabilitado &&
                /^[A-ZÑ]+(?: [A-ZÑ]+)*$/.test(normalizada) &&
                normalizada.length >= 3
              ) {
                void enviar({ accion: "guess", datos: { word: normalizada } });
              }
            }}
          >
            <label htmlFor={campo} className="text-sm font-semibold text-white">
              ¿Ya sabes la palabra?
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id={campo}
                value={respuesta}
                onChange={(evento) => setRespuesta(evento.target.value)}
                type="text"
                maxLength={40}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                enterKeyHint="go"
                disabled={deshabilitado}
                placeholder="Escríbela aquí"
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-zinc-700 bg-black px-3 text-base text-white placeholder:text-zinc-500 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#ff6474]"
              />
              <button
                type="submit"
                disabled={
                  deshabilitado ||
                  normalizada.length < 3 ||
                  !/^[A-ZÑ]+(?: [A-ZÑ]+)*$/.test(normalizada)
                }
                className="min-h-11 shrink-0 rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-3 text-sm font-bold text-white disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-white"
              >
                Adivinar
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Cada intento cambia el turno. Gana quien acierte dos palabras.
            </p>
          </form>
        </>
      )}

      {estado.history.length > 0 && (
        <div
          className="mt-4 rounded-xl border border-zinc-800 px-3 py-2 text-left"
          aria-label="Últimos intentos"
        >
          {estado.history.slice(-3).map((intento, indice) => (
            <p
              key={`${estado.round}-${estado.history.length}-${indice}`}
              className="py-1 text-xs leading-relaxed text-zinc-300"
            >
              <strong className="text-white">
                {intento.user_id === usuarioId ? "Tú" : "Tu pareja"}:
              </strong>{" "}
              {intento.guess} · {intento.correct ? "Acierto" : "Sin acierto"}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
