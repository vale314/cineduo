"use client";

import Link from "next/link";
import { useLayoutEffect, type ReactNode } from "react";

type Posicion = {
  version: 1;
  y: number;
  tituloId: number;
  desplazamiento: number | null;
  origen: string;
  restaurar: boolean;
};

const memoria = new Map<string, Posicion>();
const prefijo = "cineduo:posicion-cartelera:";

function leer(ruta: string): Posicion | null {
  const recordada = memoria.get(ruta);
  if (recordada) return recordada;
  try {
    const guardada = sessionStorage.getItem(prefijo + ruta);
    if (!guardada) return null;
    const posicion = JSON.parse(guardada) as Partial<Posicion>;
    if (posicion.version !== 1 || typeof posicion.y !== "number" ||
        !Number.isFinite(posicion.y) || posicion.y < 0 ||
        !Number.isSafeInteger(posicion.tituloId) || posicion.tituloId! < 1 ||
        typeof posicion.origen !== "string" || typeof posicion.restaurar !== "boolean" ||
        !(posicion.desplazamiento === null ||
          (typeof posicion.desplazamiento === "number" && Number.isFinite(posicion.desplazamiento)))) {
      return null;
    }
    memoria.set(ruta, posicion as Posicion);
    return posicion as Posicion;
  } catch {
    return null;
  }
}

function escribir(ruta: string, posicion: Posicion) {
  memoria.set(ruta, posicion);
  try {
    sessionStorage.setItem(prefijo + ruta, JSON.stringify(posicion));
  } catch {
    // Si el navegador bloquea sessionStorage, se conserva en memoria.
  }
}

function tarjeta(ruta: string, tituloId: number) {
  return [...document.querySelectorAll<HTMLElement>(`[data-titulo-cartelera="${tituloId}"]`)]
    .find((elemento) =>
      elemento.closest<HTMLElement>("[data-cartelera-resultados]")
        ?.dataset.carteleraResultados === ruta && elemento.getClientRects().length > 0,
    );
}

function guardar(ruta: string, tituloId: number, origen = location.pathname + location.search) {
  escribir(ruta, {
    version: 1,
    y: window.scrollY,
    tituloId,
    desplazamiento: tarjeta(ruta, tituloId)?.getBoundingClientRect().top ?? null,
    origen,
    restaurar: false,
  });
}

function prepararRegreso(ruta: string, tituloId: number, inicioSiFalta: boolean) {
  const posicion = leer(ruta);
  if (posicion?.tituloId === tituloId) {
    escribir(ruta, { ...posicion, restaurar: true });
  } else if (inicioSiFalta) {
    escribir(ruta, {
      version: 1, y: 0, tituloId, desplazamiento: null,
      origen: ruta, restaurar: true,
    });
  }
}

function rutaNormalizada(ruta: string) {
  const url = new URL(ruta, location.origin);
  url.searchParams.sort();
  return url.pathname + url.search;
}

function idDeFicha() {
  const id = Number(new URL(location.href).searchParams.get("titulo"));
  return Number.isSafeInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

export function EnlaceFichaCartelera({
  href, rutaResultados, tituloId, className, children,
}: {
  href: string;
  rutaResultados: string;
  tituloId: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className={className}
      onNavigate={() => guardar(rutaResultados, tituloId)}
    >
      {children}
    </Link>
  );
}

export function VolverCartelera({
  rutaResultados, tituloId, className, children,
}: {
  rutaResultados: string;
  tituloId: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={rutaResultados}
      scroll={false}
      className={className}
      onNavigate={() => prepararRegreso(rutaResultados, tituloId, true)}
    >
      {children}
    </Link>
  );
}

export function MemoriaCartelera({
  rutaResultados, tituloId,
}: {
  rutaResultados: string;
  tituloId?: number;
}) {
  useLayoutEffect(() => {
    const origen = location.pathname + location.search;
    function alRecorrerHistorial() {
      const destinoId = idDeFicha();
      if (tituloId) {
        const posicion = leer(rutaResultados);
        if (!destinoId && posicion &&
            (rutaNormalizada(location.href) === rutaNormalizada(rutaResultados) ||
             rutaNormalizada(location.href) === rutaNormalizada(posicion.origen))) {
          prepararRegreso(rutaResultados, tituloId, false);
        }
      } else if (destinoId) {
        const destino = new URL(location.href);
        destino.searchParams.delete("titulo");
        if (rutaNormalizada(destino.href) === rutaNormalizada(rutaResultados)) {
          guardar(rutaResultados, destinoId, origen);
        }
      }
    }

    // Captura antes de que el router cambie el contenido durante Atrás/Adelante.
    window.addEventListener("popstate", alRecorrerHistorial, true);
    let primerFrame = 0;
    let segundoFrame = 0;
    const posicion = tituloId ? null : leer(rutaResultados);
    if (posicion?.restaurar) {
      const restaurar = () => {
        const elemento = tarjeta(rutaResultados, posicion.tituloId);
        const destino = elemento && posicion.desplazamiento !== null
          ? window.scrollY + elemento.getBoundingClientRect().top - posicion.desplazamiento
          : posicion.y;
        window.scrollTo({ left: 0, top: Math.max(0, destino), behavior: "instant" });
      };
      // Espera al contenido de la ruta y a la gestión de scroll de Next.js.
      primerFrame = requestAnimationFrame(() => {
        restaurar();
        segundoFrame = requestAnimationFrame(() => {
          restaurar();
          if (leer(rutaResultados) === posicion) {
            escribir(rutaResultados, { ...posicion, restaurar: false });
          }
        });
      });
    }
    return () => {
      window.removeEventListener("popstate", alRecorrerHistorial, true);
      cancelAnimationFrame(primerFrame);
      cancelAnimationFrame(segundoFrame);
    };
  }, [rutaResultados, tituloId]);
  return null;
}
