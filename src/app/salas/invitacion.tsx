"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Idioma } from "@/lib/i18n/config";
import { obtenerTextosSalas } from "@/lib/i18n/salas";

export default function Invitacion({
  codigo,
  idioma = "es",
}: {
  codigo: string;
  idioma?: Idioma;
}) {
  const t = obtenerTextosSalas(idioma);
  const router = useRouter();
  const [enlace, setEnlace] = useState("");
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [router]);

  async function compartir() {
    const url = new URL("/invitar", window.location.origin);
    url.searchParams.set("c", codigo);
    setEnlace(url.href);
    if (navigator.share) {
      try {
        await navigator.share({
          title: t.tituloCompartir,
          url: url.href,
        });
      } catch {
        /* El enlace sigue disponible para copiar. */
      }
    } else {
      try {
        await navigator.clipboard.writeText(url.href);
      } catch {
        /* Copia manual. */
      }
    }
  }

  return (
    <div lang={idioma} className="mt-7 space-y-3">
      <button
        type="button"
        onClick={compartir}
        className="flex min-h-14 w-full items-center justify-center rounded-[14px] border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-5 py-3 font-bold text-white shadow-[0_10px_28px_#e11d3538] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-safe:transition-transform motion-safe:active:scale-[0.98]"
      >
        {t.compartirEnlace}
      </button>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-4">
        <p className="text-sm text-zinc-400">{t.codigoInvitacion}</p>
        <code className="mt-1 block break-all font-mono text-xl font-semibold tracking-[0.12em] text-white">
          {codigo}
        </code>
      </div>

      {enlace && (
        <label className="block rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
          <span className="text-sm text-zinc-300">{t.enlaceCopiar}</span>
          <input
            readOnly
            value={enlace}
            onFocus={(evento) => evento.currentTarget.select()}
            className="mt-2 min-h-11 w-full rounded-xl border border-zinc-700 bg-black px-3 text-base text-white focus-visible:outline-2 focus-visible:outline-[#ff4354]"
          />
        </label>
      )}
    </div>
  );
}
