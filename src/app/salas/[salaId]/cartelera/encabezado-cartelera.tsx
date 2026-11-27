"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function EncabezadoCartelera({
  children,
}: {
  children: ReactNode;
}) {
  const inicio = useRef<HTMLSpanElement>(null);
  const encabezado = useRef<HTMLElement>(null);

  useEffect(() => {
    const marcador = inicio.current;
    const barra = encabezado.current;

    if (!marcador || !barra) return;

    function actualizarFondo() {
      if (!marcador || !barra) return;

      const distancia = -marcador.getBoundingClientRect().top;
      const opacidad = Math.min(1, Math.max(0, distancia / 32));
      barra.style.backgroundColor = `rgb(0 0 0 / ${opacidad})`;
    }

    actualizarFondo();
    window.addEventListener("scroll", actualizarFondo, { passive: true });
    window.addEventListener("resize", actualizarFondo);

    return () => {
      window.removeEventListener("scroll", actualizarFondo);
      window.removeEventListener("resize", actualizarFondo);
    };
  }, []);

  return (
    <>
      <span ref={inicio} aria-hidden="true" className="block h-0" />

      <header
        ref={encabezado}
        className="sticky top-0 z-40 -mx-5 flex items-center justify-between gap-3 px-5 py-3 sm:-mx-8 sm:px-8"
      >
        {children}
      </header>
    </>
  );
}
