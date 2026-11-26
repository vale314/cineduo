"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function Invitacion({ codigo }: { codigo: string }) {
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
      try { await navigator.share({ title: "Tu invitación a CineDuo", url: url.href }); }
      catch { /* El enlace sigue disponible para copiar. */ }
    } else {
      try { await navigator.clipboard.writeText(url.href); } catch { /* Copia manual. */ }
    }
  }

  return <div className="mt-6 space-y-4">
    <p>Código de invitación <strong className="block font-mono text-xl">{codigo}</strong></p>
    <button onClick={compartir} className="rounded-xl bg-[#ff907e] px-5 py-3 text-black">Compartir enlace</button>
    {enlace && <label className="block">Enlace para copiar<input className="block w-full rounded border p-2" value={enlace} readOnly onFocus={e => e.target.select()} /></label>}
  </div>;
}
