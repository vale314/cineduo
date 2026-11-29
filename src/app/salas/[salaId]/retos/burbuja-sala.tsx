"use client";

import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import type { TituloActual } from "../../estado-sala";
import type { RetoSala } from "@/lib/retos";
import VentanaReto from "./ventana-reto";

type Props = {
  salaId: string;
  usuarioId: string;
  actividad: { nombre: string; titulo: TituloActual } | null;
  reto: RetoSala | null;
  desfaseServidor: number;
};

export default function BurbujaSala({
  salaId,
  usuarioId,
  actividad,
  reto,
  desfaseServidor,
}: Props) {
  const [abierto, setAbierto] = useState<RetoSala | null>(null);
  const [solicitado, setSolicitado] = useState<string | null>(null);
  const autoAbierto = useRef("");

  useEffect(() => {
    function recibir(evento: Event) {
      if (
        evento instanceof CustomEvent &&
        evento.detail?.salaId === salaId &&
        typeof evento.detail.retoId === "string"
      )
        setSolicitado(evento.detail.retoId);
    }
    window.addEventListener("cineduo-abrir-reto", recibir);
    return () => window.removeEventListener("cineduo-abrir-reto", recibir);
  }, [salaId]);

  useEffect(() => {
    if (
      !reto ||
      document.querySelector('dialog[data-tipo-dialogo="modo"][open]')
    )
      return;
    const token = `${usuarioId}-${reto.id}-${reto.status}`;
    const automatico =
      reto.sender_id === usuarioId ||
      reto.status === "accepted" ||
      reto.status === "finished" ||
      reto.status === "cancelled";
    if (
      solicitado === reto.id ||
      (automatico && autoAbierto.current !== token)
    ) {
      autoAbierto.current = token;
      setAbierto(reto);
      setSolicitado(null);
    }
  }, [reto, solicitado, usuarioId]);

  const titulo = reto
    ? {
        id: reto.tmdb_id,
        tipo: reto.media_type,
        titulo: reto.title,
        poster: reto.poster_path,
      }
    : actividad?.titulo;
  const mensaje = reto
    ? reto.status === "finished" || reto.status === "cancelled"
      ? "Reto finalizado · Ver resultado"
      : reto.status === "accepted"
        ? "Reto aceptado"
        : reto.recipient_id === usuarioId
          ? `${reto.sender_name} te ha retado`
          : `Reto enviado a ${reto.recipient_name}`
    : actividad
      ? `${actividad.nombre} está viendo ${actividad.titulo.titulo}`
      : "";
  const filtros = new URLSearchParams();
  if (titulo) {
    filtros.set("titulo", String(titulo.id));
    if (titulo.tipo === "tv") filtros.set("tipo", "series");
  }
  const claseCirculo =
    "cineduo-circulo-sala focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
  const interior = titulo && (
    <>
      {reto && <span aria-hidden="true" className="cineduo-fuego-halo" />}
      <span className="cineduo-circulo-poster">
        {titulo.poster ? (
          <Image
            src={`https://image.tmdb.org/t/p/w185${titulo.poster}`}
            alt=""
            width={64}
            height={64}
            unoptimized
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <span aria-hidden="true" className="cineduo-circulo-vacio">
            ♥
          </span>
        )}
      </span>
      <span aria-hidden="true" className="cineduo-circulo-marca">
        {reto ? "🔥" : ""}
      </span>
    </>
  );

  // El diálogo sigue montado durante su animación aunque termine el reto.
  if (!titulo && !abierto) return null;

  return createPortal(
    <>
      <style>{`
        body:has(dialog[open]) [data-actividad-pareja] {
          visibility: hidden;
          pointer-events: none;
        }
        [data-actividad-pareja] {
          position: fixed;
          right: 1rem;
          bottom: calc(env(safe-area-inset-bottom, 0px) + 1rem);
          z-index: 35;
        }
        .cineduo-circulo-sala {
          position: relative;
          display: block;
          width: 64px;
          height: 64px;
          padding: 0;
          border-radius: 50%;
          border: 2px solid #ff4354;
          background: #080808;
          box-shadow:
            0 4px 24px #000a,
            0 0 18px #ff435433;
          cursor: pointer;
          animation: cineduoBurbujaEntrar 180ms ease-out both;
        }
        .cineduo-circulo-poster {
          position: absolute;
          inset: 2px;
          overflow: hidden;
          border-radius: 50%;
          z-index: 1;
        }
        .cineduo-circulo-vacio {
          display: grid;
          height: 100%;
          place-items: center;
          color: #ff4354;
          font-size: 28px;
        }
        .cineduo-circulo-marca {
          position: absolute;
          right: -3px;
          bottom: -3px;
          display: grid;
          place-items: center;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          border: 2px solid #080808;
          background: #ff4354;
          z-index: 2;
          font-size: 20px;
        }
        [data-reto-activo="true"] .cineduo-circulo-marca {
          width: 26px;
          height: 26px;
          border: none;
          background: #080808;
        }
        .cineduo-fuego-halo {
          position: absolute;
          inset: -8px;
          border-radius: 46% 54% 45% 55%;
          background: conic-gradient(
            from 0deg,
            #ff2d16,
            #ffb11b,
            #ff391c,
            #ffcc38,
            #e20b25,
            #ff2d16
          );
          filter: blur(8px);
          opacity: 0.85;
          animation: cineduoFuego 1.2s ease-in-out infinite alternate;
        }
        [data-reto-activo="true"] .cineduo-circulo-sala {
          border-color: #ffad34;
          box-shadow:
            0 0 18px #ff531dcc,
            0 0 38px #ff1d1577;
        }
        .cineduo-aviso-sala {
          position: absolute;
          right: 0;
          bottom: calc(100% + 14px);
          width: min(16rem, calc(100vw - 2rem));
          margin: 0;
          padding: 10px 12px;
          border-radius: 14px;
          border: 1px solid #ffffff24;
          background: #080808f2;
          color: white;
          font-size: 13px;
          line-height: 1.4;
          box-shadow: 0 8px 24px #0008;
          pointer-events: none;
          animation: cineduoBurbujaEntrar 180ms ease-out both;
        }
        [data-reto-activo="true"] .cineduo-aviso-sala {
          border-color: #ff783e88;
        }
        @keyframes cineduoBurbujaEntrar {
          from {
            opacity: 0;
            transform: translateY(8px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
        @keyframes cineduoFuego {
          from {
            transform: rotate(-12deg) scale(0.98);
            opacity: 0.65;
          }
          to {
            transform: rotate(15deg) scale(1.12);
            opacity: 1;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .cineduo-circulo-sala,
          .cineduo-aviso-sala,
          .cineduo-fuego-halo {
            animation: none;
          }
        }
        `}</style>
      {titulo && (
        <div data-actividad-pareja data-reto-activo={Boolean(reto)}>
          <p
            key={
              reto ? `${reto.id}-${reto.status}` : `${titulo.tipo}-${titulo.id}`
            }
            role="status"
            className="cineduo-aviso-sala"
          >
            {mensaje}
          </p>
          {reto ? (
            <button
              type="button"
              className={claseCirculo}
              aria-label={`${mensaje}. Abrir reto.`}
              title={mensaje}
              onClick={() => setAbierto(reto)}
            >
              {interior}
            </button>
          ) : (
            <Link
              href={`/salas/${salaId}/cartelera?${filtros}`}
              prefetch={false}
              aria-label={`${mensaje}. Abrir ficha.`}
              title={mensaje}
              className={claseCirculo}
            >
              {interior}
            </Link>
          )}
        </div>
      )}
      {abierto && (
        <VentanaReto
          key={abierto.id}
          reto={reto?.id === abierto.id ? reto : abierto}
          usuarioId={usuarioId}
          desfaseServidor={desfaseServidor}
          vigente={reto?.id === abierto.id}
          onCerrar={() => {
            setAbierto(null);
            setSolicitado(null);
          }}
        />
      )}
    </>,
    document.body,
  );
}
