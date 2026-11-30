"use client";

import type { PropsJuego } from "@/lib/partidas/tipos";
import { nombreAsiento, type EstadoAsientos } from "./tipos";

function Silla({ segura }: { segura: boolean }) {
  const fondo = segura ? "#12613e" : "#90152a";
  const borde = segura ? "#6beaab" : "#ff6376";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      style={{ width: "78%", maxWidth: 58, aspectRatio: "1" }}
    >
      <rect
        x="17"
        y="6"
        width="30"
        height="30"
        rx="8"
        fill={fondo}
        stroke={borde}
        strokeWidth="1.5"
      />
      <path
        d="M17 30h30l3 15a4 4 0 0 1-4 5H18a4 4 0 0 1-4-5l3-15Z"
        fill={fondo}
        stroke={borde}
        strokeWidth="1.5"
      />
      <rect
        x="9"
        y="27"
        width="9"
        height="22"
        rx="4"
        fill={fondo}
        stroke={borde}
        strokeWidth="1.5"
      />
      <rect
        x="46"
        y="27"
        width="9"
        height="22"
        rx="4"
        fill={fondo}
        stroke={borde}
        strokeWidth="1.5"
      />
      <path
        d="M19 50v7m26-7v7M20 39h24"
        stroke={borde}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function TableroAsientos({
  estado,
  usuarioId,
  bloqueado,
  enviar,
}: PropsJuego<EstadoAsientos>) {
  const miTurno = estado.turn_user_id === usuarioId;
  const exploto = estado.exploded_index !== null;
  const seguros = estado.seats.filter((s) => s === "safe").length;
  return (
    <section aria-label="Sala de Asiento explosivo" className="mt-3">
      <style>{`
      .cineduo-asientos-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; }
      .cineduo-asiento { position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; width:100%; min-height:72px; aspect-ratio:.86; border:1px solid #49212a; border-radius:13px; padding:7px 2px 5px; background:#170a0e; color:white; cursor:pointer; -webkit-tap-highlight-color:transparent; transition:background 140ms,border-color 140ms; }
      .cineduo-asiento:focus-visible { outline:2px solid white; outline-offset:3px; }
      .cineduo-asiento:not(:disabled):hover { border-color:#ff6474; background:#310d16; }
      .cineduo-asiento:disabled { cursor:default; }
      .cineduo-asiento[data-estado="safe"] { background:#061e14; border-color:#2b9a62; }
      .cineduo-asiento[data-estado="bomb"] { background:#510b18; border-color:#ff4354; box-shadow:0 0 24px #ff253b88; }
      .cineduo-asiento-check { position:absolute; top:3px; right:3px; display:grid; place-items:center; width:22px; height:22px; border-radius:50%; background:#128448; color:white; }
      .cineduo-asiento-bomba { position:absolute; top:20%; left:50%; transform:translateX(-50%); font-size:32px; line-height:1; }
      .cineduo-asiento[data-estado="bomb"]::after { content:""; position:absolute; inset:5px; pointer-events:none; border:3px solid #ff6674; border-radius:50%; animation:cineduoAsientoEstallar 850ms ease-out both; }
      .cineduo-asientos-grid[data-exploto="true"] { animation:cineduoAsientoTemblar 360ms ease-in-out; }
      @keyframes cineduoAsientoEstallar { from { opacity:1; transform:scale(.3); } to { opacity:0; transform:scale(3); } }
      @keyframes cineduoAsientoTemblar { 0%,100% { transform:none; } 20%,60% { transform:translateX(-5px); } 40%,80% { transform:translateX(5px); } }
      @media(prefers-reduced-motion:reduce) { .cineduo-asiento { transition:none; } .cineduo-asientos-grid,.cineduo-asiento::after { animation:none!important; } }
    `}</style>
      <h3 className="text-xl font-extrabold text-white">
        Selecciona tu asiento…
      </h3>
      <p className="mt-1 text-sm font-semibold text-[#ff6474]">
        pero no explotes 💣
      </p>
      <div aria-hidden="true" className="mx-4 mb-5 mt-5 text-center">
        <div
          style={{
            height: 9,
            borderTop: "3px solid #dedee7",
            borderRadius: "50%",
            boxShadow: "0 -7px 18px #ffffff16",
          }}
        />
        <span className="text-[10px] tracking-[0.3em] text-zinc-500">
          PANTALLA
        </span>
      </div>
      <p
        role="status"
        className="mb-3 min-h-6 text-sm font-semibold text-white"
      >
        {exploto
          ? estado.loser_id === usuarioId
            ? "¡BOOM! Encontraste la bomba"
            : "¡BOOM! Tu pareja encontró la bomba"
          : miTurno
            ? "Tu turno · Elige una silla"
            : "Tu pareja está eligiendo asiento…"}
      </p>
      <div className="cineduo-asientos-grid" data-exploto={exploto}>
        {estado.seats.map((asiento, indice) => (
          <button
            key={indice}
            type="button"
            className="cineduo-asiento"
            data-asiento={indice}
            data-estado={asiento ?? "hidden"}
            disabled={bloqueado || !miTurno || asiento !== null || exploto}
            aria-label={
              asiento === "safe"
                ? `Asiento ${nombreAsiento(indice)} seguro`
                : asiento === "bomb"
                  ? `Bomba en el asiento ${nombreAsiento(indice)}`
                  : `Elegir asiento ${nombreAsiento(indice)}`
            }
            onClick={() => {
              void enviar({ accion: "choose", datos: { index: indice } });
            }}
          >
            <Silla segura={asiento === "safe"} />
            {asiento === "safe" && (
              <span aria-hidden="true" className="cineduo-asiento-check">
                <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
                  <path
                    d="m5 12 4 4L19 6"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            )}
            {asiento === "bomb" && (
              <span aria-hidden="true" className="cineduo-asiento-bomba">
                💥
              </span>
            )}
            <span aria-hidden="true" className="mt-1 text-xs font-bold">
              {nombreAsiento(indice)}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs text-zinc-400">
        Una bomba oculta · {seguros}{" "}
        {seguros === 1 ? "asiento seguro" : "asientos seguros"}
      </p>
      {estado.last_move && (
        <p aria-live="polite" className="mt-2 min-h-5 text-xs text-zinc-300">
          {estado.last_move.user_id === usuarioId
            ? "Elegiste"
            : "Tu pareja eligió"}{" "}
          {nombreAsiento(estado.last_move.index)} ·{" "}
          {estado.last_move.safe ? "Seguro ✓" : "Bomba 💣"}
        </p>
      )}
    </section>
  );
}
