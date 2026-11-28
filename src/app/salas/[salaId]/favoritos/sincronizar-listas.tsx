"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

export default function SincronizarListas() {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  useEffect(() => {
    function actualizar() {
      if (
        !document.hidden &&
        !pendiente &&
        !document.querySelector("[data-calificacion-abierta]")
      )
        iniciarTransicion(() => router.refresh());
    }
    const intervalo = window.setInterval(actualizar, 15000);
    window.addEventListener("focus", actualizar);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener("focus", actualizar);
    };
  }, [router, pendiente]);
  return null;
}
