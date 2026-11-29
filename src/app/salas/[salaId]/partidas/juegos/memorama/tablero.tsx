"use client";

import type { PropsJuego } from "@/lib/partidas/tipos";
import { SIMBOLOS_MEMORAMA, type EstadoMemorama } from "./tipos";

export default function TableroMemorama({
  estado,
  usuarioId,
  bloqueado,
  enviar,
}: PropsJuego<EstadoMemorama>) {
  const miTurno = estado.turn_user_id === usuarioId;
  return (
    <section aria-label="Tablero de Memorama" className="mt-4">
      <style>{`
        .cineduo-carta { position:relative; width:100%; aspect-ratio:1; padding:0; border:0; border-radius:12px; background:transparent; perspective:600px; cursor:pointer; -webkit-tap-highlight-color:transparent; }
        .cineduo-carta:disabled { cursor:default; }
        .cineduo-carta:focus-visible { outline:2px solid white; outline-offset:3px; }
        .cineduo-carta-interior { position:absolute; inset:0; transform-style:preserve-3d; transition:transform 220ms ease; }
        .cineduo-carta[data-visible="true"] .cineduo-carta-interior { transform:rotateY(180deg); }
        .cineduo-cara { position:absolute; inset:0; display:grid; place-items:center; border-radius:12px; backface-visibility:hidden; -webkit-backface-visibility:hidden; }
        .cineduo-reverso { border:1px solid #ff435455; background:linear-gradient(145deg,#2b0910,#12070a); color:#ff6474; font-size:clamp(20px,6vw,30px); }
        .cineduo-frente { transform:rotateY(180deg); border:1px solid #ff4354; background:#2a0c13; font-size:clamp(25px,7vw,36px); }
        .cineduo-carta[data-encontrada="true"] .cineduo-frente { border-color:#ffffff44; background:#161616; }
        @media(prefers-reduced-motion:reduce) { .cineduo-carta-interior { transition:none; } }
      `}</style>
      <p
        role="status"
        className="mb-3 min-h-6 text-sm font-semibold text-white"
      >
        {estado.open.length === 2
          ? "Veamos esas cartas…"
          : miTurno
            ? "Tu turno · Elige dos cartas"
            : "Tu pareja está jugando…"}
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${estado.symbols.length === 6 ? 3 : 4}, minmax(0,1fr))`,
          gap: 9,
        }}
      >
        {estado.symbols.map((simbolo, indice) => {
          const encontrada = estado.found.includes(indice);
          const visible = simbolo !== null;
          return (
            <button
              key={`${estado.round}-${indice}`}
              type="button"
              className="cineduo-carta"
              data-carta={indice}
              data-visible={visible}
              data-encontrada={encontrada}
              disabled={
                bloqueado || !miTurno || visible || estado.open.length >= 2
              }
              aria-label={`Carta ${indice + 1}${encontrada ? ", pareja encontrada" : visible ? `, ${SIMBOLOS_MEMORAMA[simbolo]}` : ", boca abajo"}`}
              onClick={() => {
                void enviar({ accion: "flip", datos: { index: indice } });
              }}
            >
              <span className="cineduo-carta-interior" aria-hidden="true">
                <span className="cineduo-cara cineduo-reverso">✦</span>
                <span className="cineduo-cara cineduo-frente">
                  {simbolo === null ? "" : SIMBOLOS_MEMORAMA[simbolo]}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
