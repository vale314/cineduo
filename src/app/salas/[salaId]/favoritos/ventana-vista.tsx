"use client";

import Image from "next/image";
import type { Idioma } from "@/lib/i18n/config";
import {
  obtenerTextosFavoritos,
  formatearTextoFavoritos,
} from "@/lib/i18n/favoritos";

import { createPortal } from "react-dom";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { guardarVistaConCalificacion } from "./actions";

export default function VentanaVista({
  salaId,
  tipo,
  tituloId,
  titulo,
  poster,
  calificacionInicial = 0,
  onCerrar,
  idioma = "es",
}: {
  salaId: string;
  tipo: "movie" | "tv";
  tituloId: number;
  titulo: string;
  poster: string | null;
  calificacionInicial?: number;
  onCerrar: () => void;
  idioma?: Idioma;
}) {
  const t = obtenerTextosFavoritos(idioma);
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const guardando = useRef(false);
  const requiereActualizacion = useRef(false);
  const cerrandoRef = useRef(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [calificacion, setCalificacion] = useState(calificacionInicial);
  const [pendiente, setPendiente] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  const [error, setError] = useState("");

  const tituloVentana = useId();
  const pregunta = useId();

  useEffect(() => {
    const panel = dialogo.current;
    if (!panel) return;

    if (!panel.open) panel.showModal();

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      if (temporizador.current) {
        clearTimeout(temporizador.current);
      }

      panel.close();
      document.body.style.overflow = overflowAnterior;
    };
  }, []);

  function cerrar() {
    if (guardando.current || cerrandoRef.current) return;

    cerrandoRef.current = true;
    setCerrando(true);

    const reducirMovimiento = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    temporizador.current = setTimeout(
      () => {
        dialogo.current?.close();
        onCerrar();

        if (requiereActualizacion.current) {
          router.refresh();
        }
      },
      reducirMovimiento ? 0 : 160,
    );
  }

  async function confirmar(form: FormData) {
    if (guardando.current || cerrandoRef.current) return;

    if (!calificacion) {
      setError(t.seleccionaEstrellas);
      return;
    }

    guardando.current = true;
    setPendiente(true);
    setError("");
    requiereActualizacion.current = true;

    try {
      const resultado = await guardarVistaConCalificacion(form);

      if (resultado.error) {
        setError(resultado.error);
        return;
      }
    } catch {
      setError(t.errorConfirmar);
      return;
    } finally {
      guardando.current = false;
      setPendiente(false);
    }

    cerrar();
  }

  return createPortal(
    <dialog
      lang={idioma}
      ref={dialogo}
      data-calificacion-abierta
      data-cerrando={cerrando ? "true" : undefined}
      aria-labelledby={tituloVentana}
      style={{
        position: "fixed",
        inset: 0,
        margin: "auto",
        width: "calc(100% - 2rem)",
        maxWidth: "24rem",
        maxHeight: "calc(100dvh - 2rem)",
        overflowY: "auto",
        overscrollBehavior: "contain",
        padding: 0,
        border: "1px solid rgba(255, 255, 255, 0.14)",
        borderRadius: "24px",
        backgroundColor: "rgba(8, 8, 8, 0.96)",
        color: "#ffffff",
        boxShadow: "0 24px 80px rgba(0, 0, 0, 0.7)",
        animation: `${
          cerrando ? "cineduoVistaSalir" : "cineduoVistaEntrar"
        } 160ms ease-out both`,
      }}
      onCancel={(evento) => {
        evento.preventDefault();
        cerrar();
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) {
          cerrar();
        }
      }}
    >
      <style>{`
        dialog[data-calificacion-abierta]::backdrop {
          background: rgba(0, 0, 0, 0.72);
          backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
          animation: cineduoFondoEntrar 160ms ease-out both;
        }

        dialog[data-calificacion-abierta][data-cerrando="true"]::backdrop {
          animation: cineduoFondoSalir 160ms ease-out both;
        }

        @keyframes cineduoVistaEntrar {
          from {
            opacity: 0;
            transform: translateY(12px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes cineduoVistaSalir {
          from {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
          to {
            opacity: 0;
            transform: translateY(8px) scale(0.98);
          }
        }

        @keyframes cineduoFondoEntrar {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes cineduoFondoSalir {
          from { opacity: 1; }
          to { opacity: 0; }
        }

        @media (prefers-reduced-motion: reduce) {
          dialog[data-calificacion-abierta],
          dialog[data-calificacion-abierta]::backdrop {
            animation-duration: 1ms !important;
          }
        }
      `}</style>

      <div className="relative px-6 pb-6 pt-14 text-center" inert={cerrando}>
        <button
          type="button"
          onClick={cerrar}
          disabled={pendiente}
          aria-label={t.cerrarVentana}
          className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full text-3xl text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#ff6474] disabled:opacity-40"
        >
          ×
        </button>

        {poster ? (
          <Image
            src={`https://image.tmdb.org/t/p/w342${poster}`}
            alt={formatearTextoFavoritos(t.poster, { titulo })}
            width={342}
            height={513}
            unoptimized
            className="mx-auto aspect-[2/3] w-28 rounded-xl border border-white/10 object-cover shadow-[0_12px_32px_#0008] sm:w-32"
          />
        ) : (
          <div
            aria-hidden="true"
            className="mx-auto aspect-[2/3] w-28 rounded-xl bg-zinc-900"
          />
        )}

        <h2
          id={tituloVentana}
          className="mt-4 break-words text-xl font-extrabold leading-tight text-white"
        >
          {titulo}
        </h2>

        <p id={pregunta} className="mt-5 text-base font-medium text-white">
          {tipo === "tv"
            ? t.preguntaSerie
            : t.preguntaPelicula}
        </p>

        <form action={confirmar} className="mt-3" aria-busy={pendiente}>
          <input type="hidden" name="sala" value={salaId} />
          <input type="hidden" name="tipo" value={tipo} />
          <input type="hidden" name="titulo" value={tituloId} />
          <input type="hidden" name="rating" value={calificacion} />

          <fieldset disabled={pendiente} className="border-0 p-0">
            <legend className="sr-only">
              {t.escalaCalificacion}
            </legend>

            <div
              className="flex justify-center gap-1"
              role="group"
              aria-labelledby={pregunta}
            >
              {[1, 2, 3, 4, 5].map((valor) => (
                <button
                  key={valor}
                  type="button"
                  onClick={() => {
                    setCalificacion(valor);
                    setError("");
                  }}
                  aria-label={formatearTextoFavoritos(t.estrellas, { numero: valor })}
                  aria-pressed={calificacion === valor}
                  className={`flex size-11 items-center justify-center rounded-lg text-4xl focus-visible:outline-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150 motion-safe:active:scale-95 ${
                    valor <= calificacion ? "text-[#ff4354]" : "text-zinc-600"
                  }`}
                >
                  ★
                </button>
              ))}
            </div>

            <p role="status" className="mt-2 min-h-5 text-sm text-zinc-300">
              {calificacion ? formatearTextoFavoritos(t.nota, { numero: calificacion }) : ""}
            </p>

            <button
              type="submit"
              disabled={!calificacion || pendiente}
              className="mt-4 min-h-12 w-full rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-4 font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-40 motion-safe:transition-opacity"
            >
              {pendiente ? t.guardando : t.listo}
            </button>
          </fieldset>

          {error && (
            <p role="alert" className="mt-3 text-sm text-red-200">
              {error}
            </p>
          )}
        </form>
      </div>
    </dialog>,
    document.body,
  );
}
