"use client";

import { useActionState, type ReactNode } from "react";
import { modificarFavorito } from "./actions";

export const claseBotonFavorito =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm font-semibold text-white hover:border-[#ff4354] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6474] disabled:opacity-50";

export default function FormularioFavorito({
  salaId,
  tipo,
  tituloId,
  accion,
  children,
  className = claseBotonFavorito,
}: {
  salaId: string;
  tipo: "movie" | "tv";
  tituloId: number;
  accion: "agregar" | "quitar" | "visto" | "pendiente" | "calificar";
  children: ReactNode;
  className?: string;
}) {
  const [estado, action, pendiente] = useActionState(modificarFavorito, {
    error: "",
    mensaje: "",
  });

  return (
    <form action={action}>
      <input type="hidden" name="sala" value={salaId} />
      <input type="hidden" name="tipo" value={tipo} />
      <input type="hidden" name="titulo" value={tituloId} />
      <input type="hidden" name="accion" value={accion} />
      <fieldset
        disabled={pendiente}
        className="min-w-0 border-0 p-0"
        aria-busy={pendiente}
      >
        {accion === "calificar" ? (
          children
        ) : (
          <button type="submit" className={className} disabled={pendiente}>
            {pendiente ? "Guardando…" : children}
          </button>
        )}
      </fieldset>
      {estado.error && (
        <p role="alert" className="mt-2 text-xs text-red-200">
          {estado.error}
        </p>
      )}
      <p role="status" className="sr-only">
        {estado.mensaje}
      </p>
    </form>
  );
}
