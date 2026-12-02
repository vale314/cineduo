"use client";

import { useRef, useState } from "react";
import type { Idioma } from "@/lib/i18n/config";
import { obtenerTextosCartelera, traducirErrorCrearReto } from "@/lib/i18n/cartelera";
import { abrirReto, avisarCambioReto, type ModoReto } from "@/lib/retos";
import { crearReto } from "./actions";
import DialogoReto from "./dialogo-reto";

export default function BotonRetar({
  salaId,
  tipo,
  tituloId,
  idioma = "es",
}: {
  salaId: string;
  tipo: "movie" | "tv";
  tituloId: number;
  idioma?: Idioma;
}) {
  const t = obtenerTextosCartelera(idioma).retos;
  const enviando = useRef(false);
  const [abierto, setAbierto] = useState(false);
  const [modo, setModo] = useState<ModoReto | null>(null);
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState<string | null>(null);

  function cerrarModo() {
    setAbierto(false);
    if (enviado) abrirReto(salaId, enviado);
  }

  async function enviar(form: FormData) {
    if (enviando.current || !modo) return;
    enviando.current = true;
    setPendiente(true);
    setError("");
    try {
      const resultado = await crearReto(form);
      if (resultado.error || !resultado.id) {
        setError(traducirErrorCrearReto(resultado.error, idioma));
        return;
      }
      avisarCambioReto(salaId);
      setEnviado(resultado.id);
    } catch {
      setError(t.errorConfirmar);
    } finally {
      enviando.current = false;
      setPendiente(false);
    }
  }

  return (
    <>
      <div className="mt-3 text-center sm:text-left">
        <button
          type="button"
          onClick={() => {
            setEnviado(null);
            setError("");
            setModo(null);
            setAbierto(true);
          }}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_24px_#e11d352b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span aria-hidden="true">🔥</span>{t.retar}
        </button>
      </div>
      {abierto && (
        <DialogoReto
          tipo="modo"
          idioma={idioma}
          titulo={t.elegirModo}
          bloquearCierre={pendiente}
          solicitarCierre={Boolean(enviado)}
          onCerrar={cerrarModo}
        >
          <form action={enviar} aria-busy={pendiente}>
            <input type="hidden" name="sala" value={salaId} />
            <input type="hidden" name="tipo" value={tipo} />
            <input type="hidden" name="titulo" value={tituloId} />
            <input type="hidden" name="modo" value={modo ?? ""} />
            <fieldset disabled={pendiente} className="border-0 p-0">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: "roulette", icono: "🎡", nombre: t.ruleta },
                  { id: "partner", icono: "💑", nombre: t.parejaElige },
                ].map((opcion) => (
                  <button
                    key={opcion.id}
                    type="button"
                    onClick={() => setModo(opcion.id as ModoReto)}
                    aria-pressed={modo === opcion.id}
                    className={`flex min-h-36 min-w-0 flex-col items-center justify-center gap-3 rounded-2xl border px-3 py-5 text-white focus-visible:outline-2 focus-visible:outline-white ${modo === opcion.id ? "border-[#ff4354] bg-[#360b13]" : "border-zinc-700 bg-zinc-950"}`}
                  >
                    <span aria-hidden="true" className="text-4xl">
                      {opcion.icono}
                    </span>
                    <span className="text-sm font-semibold">
                      {opcion.nombre}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={!modo || pendiente}
                className="mt-5 min-h-12 w-full rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-4 font-bold text-white disabled:opacity-40"
              >
                {pendiente ? t.enviando : t.enviar}
              </button>
            </fieldset>
            {error && (
              <p role="alert" className="mt-3 text-sm text-red-200">
                {error}
              </p>
            )}
          </form>
        </DialogoReto>
      )}
    </>
  );
}
