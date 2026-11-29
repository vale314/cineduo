"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useCallback, useEffect, useRef, useState } from "react";
import { avisarCambioReto } from "@/lib/retos";
import type {
  AccionJuego,
  Partida,
  RespuestaPartida,
} from "@/lib/partidas/tipos";

export function usePartida(
  retoId: string,
  salaId: string,
  desfaseInicial: number,
) {
  const [supabase] = useState(() =>
    createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    ),
  );
  const [partida, setPartida] = useState<Partida | null>(null);
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState("");
  const [conectado, setConectado] = useState(true);
  const [desfase, setDesfase] = useState(desfaseInicial);
  const actual = useRef<Partida | null>(null);
  const activo = useRef(false);
  const ocupada = useRef(false);
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const refresco = useRef(false);
  const repetirRefresco = useRef(false);
  const falloConexion = useRef(false);

  const solicitar = useCallback(
    (
      accion: "sync" | "ready" | "move" | "cancel" | "ack",
      movimiento?: AccionJuego,
    ) => {
      const revisionEnviada = actual.current?.revision ?? null;
      const operacion = cola.current
        .catch(() => undefined)
        .then(async () => {
          if (!activo.current) return false;
          const inicio = Date.now();
          const abortar = new AbortController();
          const timer = setTimeout(() => abortar.abort(), 12000);
          try {
            const { data, error: fallo } = await supabase
              .rpc("cineduo_partida_accion", {
                p_reto_id: retoId,
                p_accion: accion,
                p_revision: revisionEnviada,
                p_movimiento: movimiento?.accion ?? null,
                p_datos: movimiento?.datos ?? {},
              })
              .abortSignal(abortar.signal);
            if (!activo.current) return false;
            if (fallo) {
              if (fallo.code === "P0001" || fallo.code === "22023") {
                setError(fallo.message);
              } else {
                falloConexion.current = true;
                setConectado(false);
                setError(
                  "No pudimos conectar con la partida. Intenta de nuevo.",
                );
              }
              return false;
            }
            const respuesta = data as RespuestaPartida;
            const ahoraServidor = Date.parse(respuesta.server_now);
            if (Number.isFinite(ahoraServidor))
              setDesfase(ahoraServidor - (inicio + Date.now()) / 2);
            const nueva = respuesta.partida;
            if (
              nueva &&
              (!actual.current || nueva.revision >= actual.current.revision)
            ) {
              actual.current = nueva;
              setPartida(nueva);
            }
            setConectado(true);
            if (falloConexion.current) {
              setError("");
              falloConexion.current = false;
            }
            if (accion !== "sync")
              setError(
                respuesta.desactualizado
                  ? "El tablero se actualizó. Vuelve a elegir tu carta."
                  : "",
              );
            if (
              accion === "cancel" ||
              accion === "ack" ||
              nueva?.status === "finished"
            )
              avisarCambioReto(salaId);
            return true;
          } catch {
            if (activo.current) {
              falloConexion.current = true;
              setConectado(false);
              setError("Se interrumpió la conexión. Tu partida está guardada.");
            }
            return false;
          } finally {
            clearTimeout(timer);
          }
        });
      cola.current = operacion;
      return operacion;
    },
    [retoId, salaId, supabase],
  );

  const sincronizar = useCallback(
    async function actualizar() {
      if (!activo.current || document.hidden) return;
      if (refresco.current) {
        repetirRefresco.current = true;
        return;
      }
      refresco.current = true;
      try {
        await solicitar("sync");
      } finally {
        refresco.current = false;
        if (repetirRefresco.current && activo.current) {
          repetirRefresco.current = false;
          queueMicrotask(() => {
            void actualizar();
          });
        }
      }
    },
    [solicitar],
  );

  useEffect(() => {
    activo.current = true;
    void sincronizar();
    function alCambiar(evento: Event) {
      if (!(evento instanceof CustomEvent) || evento.detail?.retoId !== retoId)
        return;
      const nueva = evento.detail.partida as Partida | undefined;
      if (
        nueva?.challenge_id === retoId &&
        Number.isInteger(nueva.revision) &&
        (!actual.current || nueva.revision > actual.current.revision)
      ) {
        actual.current = nueva;
        setPartida(nueva);
      }
      void sincronizar();
    }
    const timer = setInterval(() => {
      void sincronizar();
    }, 5000);
    window.addEventListener("cineduo-partida-cambiada", alCambiar);
    window.addEventListener("online", sincronizar);
    window.addEventListener("pageshow", sincronizar);
    document.addEventListener("visibilitychange", sincronizar);
    return () => {
      activo.current = false;
      clearInterval(timer);
      window.removeEventListener("cineduo-partida-cambiada", alCambiar);
      window.removeEventListener("online", sincronizar);
      window.removeEventListener("pageshow", sincronizar);
      document.removeEventListener("visibilitychange", sincronizar);
    };
  }, [retoId, sincronizar]);

  const despertar =
    partida?.status === "countdown" ? partida.starts_at : partida?.wake_at;
  useEffect(() => {
    if (
      !despertar ||
      partida?.status === "finished" ||
      partida?.status === "cancelled"
    )
      return;
    const espera = Math.max(
      80,
      Date.parse(despertar) - Date.now() - desfase + 80,
    );
    const timer = setTimeout(
      () => {
        void sincronizar();
      },
      Math.min(espera, 2147483647),
    );
    return () => clearTimeout(timer);
  }, [despertar, desfase, partida?.status, partida?.revision, sincronizar]);

  const actuar = useCallback(
    async (
      accion: "ready" | "move" | "cancel" | "ack",
      movimiento?: AccionJuego,
    ) => {
      if (ocupada.current) return false;
      ocupada.current = true;
      setPendiente(true);
      setError("");
      try {
        return await solicitar(accion, movimiento);
      } finally {
        ocupada.current = false;
        if (activo.current) setPendiente(false);
      }
    },
    [solicitar],
  );

  return { partida, pendiente, error, conectado, desfase, actuar, sincronizar };
}
