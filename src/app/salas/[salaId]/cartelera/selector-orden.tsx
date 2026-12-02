"use client";

import { useId, useTransition } from "react";
import type { Idioma } from "@/lib/i18n/config";
import { obtenerTextosCartelera } from "@/lib/i18n/cartelera";
import { useRouter } from "next/navigation";
import {
  ORDENES_CARTELERA,
  type OrdenCartelera,
} from "@/lib/tmdb/orden-cartelera";

type Props = {
  orden: OrdenCartelera;
  idioma?: Idioma;
  enBusqueda: boolean;
  opciones: { valor: OrdenCartelera; href: string }[];
};

export default function SelectorOrden({ orden, enBusqueda, opciones, idioma = "es" }: Props) {
  const t = obtenerTextosCartelera(idioma);
  const router = useRouter();
  const id = useId();
  const [pendiente, iniciarTransicion] = useTransition();

  return (
    <div className="mt-4" aria-busy={pendiente}>
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
        <label htmlFor={id} className="text-sm text-zinc-300">
          {t.ordenar}
        </label>

        <div className="relative max-w-full">
          <select
            id={id}
            defaultValue={enBusqueda ? "relevancia" : orden}
            disabled={enBusqueda || pendiente}
            aria-describedby={
              enBusqueda || orden === "valoradas" ? `${id}-nota` : undefined
            }
            onChange={(evento) => {
              const opcion = opciones.find(
                (item) => item.valor === evento.currentTarget.value,
              );
              if (!opcion) return;

              iniciarTransicion(() => {
                router.push(opcion.href, { scroll: false });
              });
            }}
            className="min-h-11 max-w-full appearance-none rounded-xl border border-zinc-800 bg-zinc-950 py-2 pl-3 pr-10 text-sm font-semibold text-white [color-scheme:dark] hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6474] disabled:cursor-default disabled:opacity-65"
          >
            {enBusqueda ? (
              <option value="relevancia">{t.relevancia}</option>
            ) : (
              ORDENES_CARTELERA.map((opcion) => (
                <option key={opcion.valor} value={opcion.valor}>
                  {t.orden[opcion.valor]}
                </option>
              ))
            )}
          </select>

          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </div>

      {(enBusqueda || orden === "valoradas") && (
        <p id={`${id}-nota`} className="mt-2 text-right text-xs text-zinc-400">
          {enBusqueda
            ? t.notaBusqueda
            : t.notaValoradas}
        </p>
      )}

      <span role="status" className="sr-only">
        {pendiente ? t.ordenando : ""}
      </span>
    </div>
  );
}
