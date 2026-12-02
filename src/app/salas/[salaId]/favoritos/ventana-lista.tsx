"use client";

import Link from "next/link";
import type { Idioma } from "@/lib/i18n/config";
import { obtenerTextosFavoritos } from "@/lib/i18n/favoritos";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

export default function VentanaLista({
  titulo,
  regreso,
  pagina,
  children,
  idioma = "es",
}: {
  titulo: string;
  regreso: string;
  pagina: number;
  children: ReactNode;
  idioma?: Idioma;
}) {
  const t = obtenerTextosFavoritos(idioma);
  const dialogo = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const contenido = useRef<HTMLDivElement>(null);

  useEffect(() => {
    contenido.current?.scrollTo(0, 0);
  }, [pagina]);

  useEffect(() => {
    const panel = dialogo.current;
    if (!panel) return;
    if (!panel.open) panel.showModal();
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      panel.close();
      document.body.style.overflow = overflowAnterior;
    };
  }, []);

  function cerrar() {
    router.replace(regreso, { scroll: false });
  }

  return (
    <dialog
      lang={idioma}
      ref={dialogo}
      aria-labelledby="titulo-lista"
      onCancel={(evento) => {
        evento.preventDefault();
        cerrar();
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) cerrar();
      }}
      className="fixed inset-0 m-auto h-[92dvh] max-h-[92dvh] w-[calc(100%_-_1rem)] max-w-5xl overflow-hidden rounded-2xl border border-zinc-800 bg-black p-0 text-white shadow-2xl backdrop:bg-black/80"
    >
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950 px-4 py-3">
          <h2 id="titulo-lista" className="text-xl font-bold">
            {titulo}
          </h2>
          <Link
            href={regreso}
            replace
            scroll={false}
            aria-label={t.cerrarLista}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-zinc-700 text-2xl focus-visible:outline-2 focus-visible:outline-[#ff4354]"
          >
            ×
          </Link>
        </header>
        <div
          ref={contenido}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4"
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}
