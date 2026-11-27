"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

export default function MenuDesplegable({ children }: { children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const ruta = usePathname();

  useEffect(() => {
    const panel = menu.current;
    if (!panel) return;

    function cerrar() {
      panel?.removeAttribute("open");
    }

    function cerrarAlTocarFuera(evento: PointerEvent) {
      if (evento.target instanceof Node && !panel?.contains(evento.target)) {
        cerrar();
      }
    }

    cerrar();
    document.addEventListener("pointerdown", cerrarAlTocarFuera);
    window.addEventListener("popstate", cerrar);
    window.addEventListener("pageshow", cerrar);

    return () => {
      document.removeEventListener("pointerdown", cerrarAlTocarFuera);
      window.removeEventListener("popstate", cerrar);
      window.removeEventListener("pageshow", cerrar);
    };
  }, [ruta]);

  return (
    <details
      ref={menu}
      className="relative z-30 shrink-0"
      onClick={(evento) => {
        if (
          evento.target instanceof Element &&
          evento.target.closest("a[href]")
        ) {
          evento.currentTarget.open = false;
        }
      }}
      onSubmit={(evento) => {
        evento.currentTarget.open = false;
      }}
      onKeyDown={(evento) => {
        const panel = evento.currentTarget;

        if (evento.key === "Escape" && panel.open) {
          evento.preventDefault();
          panel.open = false;
          panel.querySelector("summary")?.focus();
        }
      }}
    >
      {children}
    </details>
  );
}
