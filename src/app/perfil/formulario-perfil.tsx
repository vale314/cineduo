"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import type { Idioma } from "@/lib/i18n/config";
import { obtenerTextos } from "@/lib/i18n/textos";

type Props = {
  idiomaInicial: Idioma;
  nombreInicial: string;
  paisInicial: string;
  editando: boolean;
  salaId: string | null;
  error?: string;
  guardado: boolean;
  guardar: (form: FormData) => Promise<void>;
};

function BotonGuardar({
  idioma,
  editando,
}: {
  idioma: Idioma;
  editando: boolean;
}) {
  const { pending } = useFormStatus();
  const t = obtenerTextos(idioma).perfil;

  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className="min-h-14 w-full rounded-[14px] border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-5 py-3 font-bold text-white shadow-[0_10px_28px_#e11d3538] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-wait disabled:opacity-70 motion-safe:transition-transform motion-safe:active:scale-[0.98]"
    >
      {pending
        ? t.guardando
        : editando
          ? t.guardarCambios
          : t.guardarContinuar}
    </button>
  );
}

export default function FormularioPerfil({
  idiomaInicial,
  nombreInicial,
  paisInicial,
  editando,
  salaId,
  error,
  guardado,
  guardar,
}: Props) {
  const [idioma, setIdioma] = useState<Idioma>(idiomaInicial);
  const t = obtenerTextos(idioma).perfil;

  return (
    <section lang={idioma} aria-labelledby="titulo-perfil">
      <h1
        id="titulo-perfil"
        className="mt-8 text-4xl font-extrabold tracking-tight sm:text-5xl"
      >
        {editando ? t.tituloEditar : t.tituloNuevo}
      </h1>

      <p className="mt-3 text-sm leading-relaxed text-zinc-300">
        {t.descripcion}
      </p>

      <form action={guardar} className="mt-7 space-y-6">
        {salaId && <input type="hidden" name="sala" value={salaId} />}
        {editando && <input type="hidden" name="editar" value="1" />}

        <fieldset aria-describedby="ayuda-idioma">
          <legend className="text-sm font-semibold">{t.idioma}</legend>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {(["es", "en"] as const).map((opcion) => (
              <label
                key={opcion}
                lang={opcion}
                className="flex min-h-14 cursor-pointer items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-3 text-sm font-medium has-checked:border-[#ff4354] has-checked:bg-[#24090e] has-focus-visible:outline-2 has-focus-visible:outline-[#ff6474]"
              >
                <input
                  type="radio"
                  name="idioma"
                  value={opcion}
                  checked={idioma === opcion}
                  onChange={() => setIdioma(opcion)}
                  required
                  className="size-4 shrink-0 accent-[#ff4354]"
                />
                {opcion === "es" ? "Español" : "English"}
              </label>
            ))}
          </div>
          <p id="ayuda-idioma" className="mt-2 text-xs leading-relaxed text-zinc-400">
            {t.ayudaIdioma}
          </p>
        </fieldset>

        <label className="block">
          <span className="text-sm font-semibold">{t.nombre}</span>
          <input
            name="nombre"
            autoComplete="nickname"
            defaultValue={nombreInicial}
            placeholder={t.nombrePlaceholder}
            maxLength={50}
            required
            className="mt-2 min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-base text-white placeholder:text-zinc-500 focus:border-[#ff4354] focus:outline-none"
          />
        </label>

        <fieldset>
          <legend className="text-sm font-semibold">{t.pais}</legend>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {(["MX", "US"] as const).map((codigo) => (
              <label
                key={codigo}
                className="flex min-h-14 cursor-pointer items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-3 text-sm font-medium has-checked:border-[#ff4354] has-checked:bg-[#24090e] has-focus-visible:outline-2 has-focus-visible:outline-[#ff6474]"
              >
                <input
                  type="radio"
                  name="pais"
                  value={codigo}
                  defaultChecked={paisInicial === codigo}
                  required
                  className="size-4 shrink-0 accent-[#ff4354]"
                />
                {t.paises[codigo]}
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="text-sm text-red-200">
            {error === "datos" ? t.errorDatos : t.errorGuardar}
          </p>
        )}

        {guardado && !error && idioma === idiomaInicial && (
          <p role="status" className="text-sm font-medium text-zinc-200">
            {t.guardado}
          </p>
        )}

        <BotonGuardar idioma={idioma} editando={editando} />
      </form>
    </section>
  );
}
