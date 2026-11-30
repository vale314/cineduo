"use client";

import { useEffect, useRef, useState } from "react";
import { JUEGOS_RETO, JUEGOS_DISPONIBLES, type RetoSala } from "@/lib/retos";
import { EsperaReto } from "./dialogo-reto";

type EstadoGiro = { angulo: number; cuenta: number; terminado: boolean };

export default function RuletaReto({
  reto,
  desfaseServidor,
}: {
  reto: RetoSala;
  desfaseServidor: number;
}) {
  const desfase = useRef(desfaseServidor);
  const [estado, setEstado] = useState<EstadoGiro>({
    angulo: 0,
    cuenta: 0,
    terminado: false,
  });
  useEffect(() => {
    desfase.current = desfaseServidor;
  }, [desfaseServidor]);
  const inicio = reto.roulette_starts_at
    ? Date.parse(reto.roulette_starts_at)
    : 0;
  const fin = reto.roulette_ends_at ? Date.parse(reto.roulette_ends_at) : 0;
  const slot = reto.roulette_slot;
  const sectores = reto.roulette_sector_count ?? 8;
  const arco = 360 / sectores;

  useEffect(() => {
    if (!inicio || !fin || slot === null) return;
    let frame = 0;
    const reducir = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const destino = 360 * 6 + 360 - (slot * arco + arco / 2);
    function actualizar() {
      const ahora = Date.now() + desfase.current;
      const progreso = Math.max(
        0,
        Math.min(1, (ahora - inicio) / (fin - inicio)),
      );
      const terminado = ahora >= fin;
      const curva = 1 - Math.pow(1 - progreso, 4);
      setEstado({
        angulo: reducir ? (terminado ? destino : 0) : destino * curva,
        cuenta: Math.max(0, Math.ceil((inicio - ahora) / 1000)),
        terminado,
      });
      if (!terminado) frame = requestAnimationFrame(actualizar);
    }
    actualizar();
    return () => cancelAnimationFrame(frame);
  }, [inicio, fin, slot, arco]);

  const opciones = reto.roulette_game_keys?.length
    ? reto.roulette_game_keys.map(
        (id) =>
          JUEGOS_RETO.find((juego) => juego.id === id) ?? {
            id,
            nombre: "Juego",
            icono: "🎲",
          },
      )
    : JUEGOS_DISPONIBLES;
  const elegido = JUEGOS_RETO.find(
    (opcion) => opcion.id === reto.selected_game,
  );
  return (
    <section aria-label="Ruleta compartida" className="mt-5">
      <div
        style={{
          position: "relative",
          width: "min(100%, 264px)",
          margin: "0 auto",
          aspectRatio: "1",
        }}
      >
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            top: -9,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 2,
            fontSize: 30,
            color: "white",
            lineHeight: 1,
          }}
        >
          ▼
        </span>
        <div
          aria-hidden="true"
          data-ruleta-angulo={estado.angulo}
          data-ruleta-sectores={sectores}
          style={{
            position: "absolute",
            inset: 0,
            border: "3px solid #ff6474",
            borderRadius: "50%",
            boxShadow: "0 0 30px #ff435433",
            transform: `rotate(${estado.angulo}deg)`,
            background: `repeating-conic-gradient(from 0deg, #b50f27 0deg ${arco}deg, #201015 ${arco}deg ${arco * 2}deg)`,
          }}
        >
          {Array.from({ length: sectores }, (_, indice) => {
            const radianes = ((indice * arco + arco / 2 - 90) * Math.PI) / 180;
            const juego = opciones[indice % opciones.length];
            return (
              <span
                key={indice}
                style={{
                  position: "absolute",
                  left: `${50 + 35 * Math.cos(radianes)}%`,
                  top: `${50 + 35 * Math.sin(radianes)}%`,
                  transform: "translate(-50%, -50%)",
                  fontSize: Math.max(15, Math.min(27, 250 / sectores)),
                }}
              >
                {juego.icono}
              </span>
            );
          })}
        </div>
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, -50%)",
            width: 44,
            height: 44,
            borderRadius: "50%",
            background: "#080808",
            border: "2px solid #ff6474",
          }}
        />
      </div>
      {!inicio ? (
        <EsperaReto texto="Esperando a tu pareja para girar…" />
      ) : (
        <p role="status" className="mt-5 text-base font-bold text-white">
          {estado.terminado
            ? `Juego elegido · ${elegido?.nombre ?? ""}`
            : estado.cuenta > 0
              ? `Empieza en ${estado.cuenta}…`
              : "Eligiendo el juego…"}
        </p>
      )}
      <p className="mt-3 text-xs text-zinc-400">
        {opciones.map((juego) => juego.nombre).join(" · ")}
      </p>
    </section>
  );
}
