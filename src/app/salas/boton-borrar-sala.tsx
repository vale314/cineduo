"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Idioma } from "@/lib/i18n/config";
import { formatearTextoSalas, obtenerTextosSalas } from "@/lib/i18n/salas";
import { borrarSalaPendiente } from "./actions";

type Props = {
  salaId: string;
  nombreSala: string;
  idioma: Idioma;
};

export default function BotonBorrarSala({ salaId, nombreSala, idioma }: Props) {
  const router = useRouter();
  const t = obtenerTextosSalas(idioma);
  const dialogo = useRef<HTMLDialogElement>(null);
  const actualizarAlCerrar = useRef(false);
  const tituloId = useId();
  const descripcionId = useId();
  const [borrando, setBorrando] = useState(false);
  const [actualizando, iniciarActualizacion] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const ocupado = borrando || actualizando;

  useEffect(() => {
    const elemento = dialogo.current;
    return () => elemento?.close();
  }, []);

  function abrir() {
    setError(null);
    dialogo.current?.showModal();
  }

  function cerrar() {
    if (!ocupado) dialogo.current?.close();
  }

  async function confirmar(form: FormData) {
    if (ocupado) return;
    setBorrando(true);
    setError(null);

    try {
      const resultado = await borrarSalaPendiente(form);

      if (!resultado.ok) {
        if (resultado.error === "sesion") {
          setError(t.errorSesionBorrar);
        } else if (resultado.error === "no_disponible") {
          setError(t.salaNoDisponible);
          actualizarAlCerrar.current = true;
        } else {
          setError(t.errorBorrarSala);
        }
        return;
      }

      dialogo.current?.close();
      iniciarActualizacion(() => router.refresh());
    } catch {
      setError(t.errorBorrarSala);
    } finally {
      setBorrando(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={ocupado}
        onClick={abrir}
        aria-label={formatearTextoSalas(t.borrarSalaNombre, { nombre: nombreSala })}
        title={t.borrarSala}
        className="flex size-11 shrink-0 items-center justify-center rounded-xl text-zinc-500 hover:bg-red-950/50 hover:text-[#ff6474] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6474] disabled:cursor-wait disabled:opacity-50 motion-safe:transition-colors"
      >
        <svg
          aria-hidden="true"
          className="size-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 6h18M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7M14 10v7" />
        </svg>
      </button>

      <dialog
        ref={dialogo}
        lang={idioma}
        aria-labelledby={tituloId}
        aria-describedby={descripcionId}
        onCancel={(evento) => {
          if (ocupado) evento.preventDefault();
        }}
        onClose={() => {
          if (actualizarAlCerrar.current) {
            actualizarAlCerrar.current = false;
            iniciarActualizacion(() => router.refresh());
          }
        }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-white shadow-[0_24px_80px_#000b] backdrop:bg-black/80 backdrop:backdrop-blur-sm"
      >
        <h2 id={tituloId} className="text-2xl font-extrabold tracking-tight">
          {t.confirmarBorradoTitulo}
        </h2>
        <p id={descripcionId} className="mt-3 break-words text-sm leading-relaxed text-zinc-300">
          {formatearTextoSalas(t.confirmarBorradoDescripcion, { nombre: nombreSala })}
        </p>

        <form action={confirmar} className="mt-6">
          <input type="hidden" name="sala" value={salaId} />
          {error && (
            <p role="alert" className="mb-4 text-sm leading-relaxed text-red-200">
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={cerrar}
              disabled={ocupado}
              className="min-h-12 rounded-xl border border-zinc-700 bg-white/5 px-4 py-3 text-sm font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6474] disabled:cursor-wait disabled:opacity-50"
            >
              {t.cancelarBorrado}
            </button>
            <button
              type="submit"
              disabled={ocupado}
              aria-busy={ocupado}
              className="min-h-12 rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-4 py-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-60"
            >
              {ocupado ? t.borrandoSala : t.borrarSala}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
