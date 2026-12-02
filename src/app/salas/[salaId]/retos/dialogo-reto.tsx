"use client";

import { createPortal } from "react-dom";
import type { Idioma } from "@/lib/i18n/config";
import { obtenerTextosCartelera } from "@/lib/i18n/cartelera";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export default function DialogoReto({
  titulo,
  children,
  bloquearCierre,
  solicitarCierre,
  onCerrar,
  tipo = "reto",
  idioma = "es",
}: {
  titulo: string;
  tipo?: "modo" | "reto";
  idioma?: Idioma;
  children: ReactNode;
  bloquearCierre: boolean;
  solicitarCierre: boolean;
  onCerrar: () => void;
}) {
  const t = obtenerTextosCartelera(idioma).retos;
  const panel = useRef<HTMLDialogElement>(null);
  const alCerrar = useRef(onCerrar);
  const [cerradoPorUsuario, setCerradoPorUsuario] = useState(false);
  const cerrando = solicitarCierre || cerradoPorUsuario;
  const id = useId();

  useEffect(() => {
    alCerrar.current = onCerrar;
  }, [onCerrar]);
  useEffect(() => {
    const dialogo = panel.current;
    if (!dialogo) return;
    if (!dialogo.open) dialogo.showModal();
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialogo.close();
      document.body.style.overflow = anterior;
    };
  }, []);
  useEffect(() => {
    if (!cerrando) return;
    const reducir = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = setTimeout(
      () => {
        panel.current?.close();
        alCerrar.current();
      },
      reducir ? 0 : 160,
    );
    return () => clearTimeout(timer);
  }, [cerrando]);

  function cerrar() {
    if (!bloquearCierre) setCerradoPorUsuario(true);
  }

  return createPortal(
    <dialog
      lang={idioma}
      ref={panel}
      data-ventana-reto
      data-tipo-dialogo={tipo}
      aria-labelledby={id}
      onCancel={(evento) => {
        evento.preventDefault();
        cerrar();
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) cerrar();
      }}
      style={{
        position: "fixed",
        inset: 0,
        margin: "auto",
        padding: 0,
        width: "calc(100% - 2rem)",
        maxWidth: "26rem",
        maxHeight: "calc(100dvh - 2rem)",
        overflowY: "auto",
        overscrollBehavior: "contain",
        border: "1px solid #ff435455",
        borderRadius: 24,
        backgroundColor: "#080808f5",
        color: "white",
        boxShadow: "0 24px 80px #000b, 0 0 50px #ff220d22",
        animation: `${cerrando ? "cineduoRetoSalir" : "cineduoRetoEntrar"} 160ms ease-out both`,
      }}
    >
      <style>{`
        dialog[data-ventana-reto]::backdrop {
          background: #000b;
          backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
        }
        @keyframes cineduoRetoEntrar {
          from {
            opacity: 0;
            transform: translateY(12px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
        @keyframes cineduoRetoSalir {
          from {
            opacity: 1;
            transform: none;
          }
          to {
            opacity: 0;
            transform: translateY(8px) scale(0.98);
          }
        }
        @keyframes cineduoPuntoEspera {
          0%,
          70%,
          100% {
            opacity: 0.3;
            transform: translateY(0);
          }
          35% {
            opacity: 1;
            transform: translateY(-5px);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          dialog[data-ventana-reto],
          [data-punto-espera] {
            animation-duration: 1ms !important;
            animation-iteration-count: 1 !important;
          }
        }
        `}</style>
      <div className="relative px-5 pb-6 pt-12 text-center" inert={cerrando}>
        {!bloquearCierre && (
          <button
            type="button"
            onClick={cerrar}
            aria-label={t.cerrar}
            className="absolute right-2 top-2 flex size-11 items-center justify-center rounded-full text-3xl text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
          >
            ×
          </button>
        )}
        <h2
          id={id}
          className="mb-5 break-words text-xl font-extrabold text-white"
        >
          {titulo}
        </h2>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

export function EsperaReto({ texto }: { texto: string }) {
  return (
    <div role="status" className="py-7">
      <div aria-hidden="true" className="mb-4 flex justify-center gap-2">
        {[0, 1, 2].map((indice) => (
          <span
            key={indice}
            data-punto-espera
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: "white",
              animation: `cineduoPuntoEspera 1s ${indice * 140}ms infinite ease-in-out`,
            }}
          />
        ))}
      </div>
      <p className="text-sm text-zinc-200">{texto}</p>
    </div>
  );
}
