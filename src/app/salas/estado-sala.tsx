"use client";

import { createBrowserClient } from "@supabase/ssr";
import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type TituloActual = {
  id: number;
  tipo: "movie" | "tv";
  titulo: string;
  poster: string | null;
};

type Props = {
  salaId: string;
  usuarioId: string;
  tituloActual?: TituloActual | null;
  sincronizarSelecciones?: boolean;
};

type Seleccion = {
  user_id: string;
};

type Presencia = {
  usuario_id: string;
  nombre: string;
  activo: boolean;
  actualizado: number;
  titulo: TituloActual | null;
};

function esPresencia(valor: unknown): valor is Presencia {
  if (!valor || typeof valor !== "object") return false;

  const dato = valor as Presencia;

  if (
    typeof dato.usuario_id !== "string" ||
    typeof dato.nombre !== "string" ||
    typeof dato.activo !== "boolean" ||
    !Number.isFinite(dato.actualizado)
  ) {
    return false;
  }

  if (dato.titulo === null) return true;

  const titulo = dato.titulo;

  return Boolean(
    titulo &&
    Number.isSafeInteger(titulo.id) &&
    titulo.id > 0 &&
    titulo.id <= 2147483647 &&
    (titulo.tipo === "movie" || titulo.tipo === "tv") &&
    typeof titulo.titulo === "string" &&
    titulo.titulo.length <= 500 &&
    (titulo.poster === null ||
      (typeof titulo.poster === "string" &&
        /^\/[a-z\d._-]+\.(jpg|png|webp)$/i.test(titulo.poster))),
  );
}

export default function EstadoSala({
  salaId,
  usuarioId,
  tituloActual = null,
  sincronizarSelecciones = true,
}: Props) {
  const router = useRouter();

  const [actividad, setActividad] = useState<
    (Presencia & { sala: string }) | null
  >(null);

  const titulo = useRef<TituloActual | null>(null);
  const publicar = useRef<(() => void) | null>(null);

  useEffect(() => {
    titulo.current = tituloActual;
    publicar.current?.();
  }, [tituloActual]);

  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );

    let activo = true;
    let conectado = false;
    let nombre = "Tu pareja";
    let parejaId = "";
    let ultimoDato = "";
    let ultimaRecepcion = 0;
    let cola = Promise.resolve();

    let canal: ReturnType<typeof supabase.channel> | undefined;

    function actualizarActividad() {
      if (!activo) return;

      if (!conectado || document.hidden || !canal) {
        setActividad(null);
        return;
      }

      const estados = canal.presenceState<Presencia>();

      const reciente = (estados[parejaId] ?? [])
        .filter(esPresencia)
        .filter((dato) => dato.usuario_id === parejaId && dato.activo)
        .sort((a, b) => b.actualizado - a.actualizado)[0];

      if (!reciente) {
        ultimoDato = "";
        setActividad(null);
        return;
      }

      const marca = `${reciente.actualizado}-${JSON.stringify(reciente.titulo)}`;

      if (marca !== ultimoDato) {
        ultimoDato = marca;
        ultimaRecepcion = Date.now();
      }

      setActividad(
        Date.now() - ultimaRecepcion < 45000
          ? { ...reciente, sala: salaId }
          : null,
      );
    }

    function publicarActividad() {
      cola = cola
        .then(async () => {
          if (!activo || !conectado || !canal) return;

          const visible = !document.hidden;

          const resultado = await canal.track({
            usuario_id: usuarioId,
            nombre,
            activo: visible,
            actualizado: Date.now(),
            titulo: visible ? titulo.current : null,
          });

          if (activo && resultado !== "ok") {
            setActividad(null);
          }
        })
        .catch((error) => {
          if (activo) {
            console.error("No se pudo compartir la actividad:", error);
          }
        });
    }

    function alCambiarVisibilidad() {
      publicarActividad();
      actualizarActividad();
    }

    async function conectar() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!activo || !session || session.user.id !== usuarioId) return;

      const [resultadoSala, resultadoPerfil] = await Promise.all([
        supabase
          .from("rooms")
          .select("owner_id, guest_id, redirect_room_id")
          .eq("id", salaId)
          .maybeSingle(),

        supabase
          .from("profiles")
          .select("display_name")
          .eq("id", usuarioId)
          .maybeSingle(),
      ]);

      if (!activo) return;

      if (resultadoSala.error) {
        console.error(
          "No se pudo consultar la actividad de la sala:",
          resultadoSala.error.message,
        );
        return;
      }

      const sala = resultadoSala.data;

      if (
        !sala ||
        sala.redirect_room_id ||
        (sala.owner_id !== usuarioId && sala.guest_id !== usuarioId)
      ) {
        return;
      }

      parejaId =
        sala.owner_id === usuarioId ? (sala.guest_id ?? "") : sala.owner_id;

      nombre =
        resultadoPerfil.data?.display_name?.trim().slice(0, 60) || "Tu pareja";

      await supabase.realtime.setAuth(session.access_token);

      if (!activo) return;

      canal = supabase.channel(`actividad-sala:${salaId}`, {
        config: {
          private: true,
          presence: { key: usuarioId },
        },
      });

      if (sincronizarSelecciones) {
        const filtro = {
          schema: "public",
          table: "room_preferences",
          filter: `room_id=eq.${salaId}`,
        };

        function alGuardar({ new: fila }: { new: Seleccion }) {
          if (activo && fila.user_id !== usuarioId) {
            router.refresh();
          }
        }

        canal
          .on<Seleccion>(
            "postgres_changes",
            { ...filtro, event: "INSERT" },
            alGuardar,
          )
          .on<Seleccion>(
            "postgres_changes",
            { ...filtro, event: "UPDATE" },
            alGuardar,
          );
      }

      canal
        .on("presence", { event: "sync" }, actualizarActividad)
        .subscribe((estado) => {
          if (!activo) return;

          conectado = estado === "SUBSCRIBED";

          if (conectado) {
            ultimoDato = "";
            publicarActividad();

            if (sincronizarSelecciones) {
              router.refresh();
            }
          } else {
            setActividad(null);
          }

          if (estado === "CHANNEL_ERROR" || estado === "TIMED_OUT") {
            console.error(
              "No se pudo conectar la actividad en tiempo real:",
              estado,
            );
          }
        });
    }

    publicar.current = publicarActividad;

    const intervalo = window.setInterval(() => {
      publicarActividad();
      actualizarActividad();
    }, 15000);

    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    window.addEventListener("pageshow", alCambiarVisibilidad);

    void conectar().catch((error) => {
      if (activo) {
        console.error("No se pudo iniciar la actividad:", error);
      }
    });

    return () => {
      activo = false;
      conectado = false;
      publicar.current = null;

      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      window.removeEventListener("pageshow", alCambiarVisibilidad);

      if (canal) {
        void supabase.removeChannel(canal);
      }
    };
  }, [router, salaId, usuarioId, sincronizarSelecciones]);

  if (actividad?.sala !== salaId || !actividad.titulo) return null;

  const viendo = actividad.titulo;
  const filtros = new URLSearchParams({ titulo: String(viendo.id) });

  if (viendo.tipo === "tv") {
    filtros.set("tipo", "series");
  }

  const mensaje = `${actividad.nombre} está viendo ${viendo.titulo}`;

  return createPortal(
    <div
      data-actividad-pareja
      style={{
        position: "fixed",
        right: "1rem",
        bottom: "calc(env(safe-area-inset-bottom, 0px) + 1rem)",
        zIndex: 35,
      }}
    >
      <style>{`
        body:has(dialog[open]) [data-actividad-pareja] {
          visibility: hidden;
          pointer-events: none;
        }

        .cineduo-actividad-circulo {
          animation: cineduoActividadEntrar 180ms ease-out both;
        }

        .cineduo-actividad-aviso {
          animation: cineduoActividadAviso 7s ease both;
        }

        @keyframes cineduoActividadEntrar {
          from {
            opacity: 0;
            transform: translateY(8px) scale(.9);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes cineduoActividadAviso {
          0% {
            opacity: 0;
            transform: translateY(4px);
          }
          8%, 85% {
            opacity: 1;
            transform: translateY(0);
          }
          100% {
            opacity: 0;
            transform: translateY(0);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .cineduo-actividad-circulo {
            animation: none;
          }

          .cineduo-actividad-aviso {
            animation-timing-function: steps(1, end);
          }
        }
      `}</style>

      <p
        key={`${viendo.tipo}-${viendo.id}`}
        role="status"
        className="cineduo-actividad-aviso"
        style={{
          position: "absolute",
          right: 0,
          bottom: "calc(100% + 12px)",
          width: "min(16rem, calc(100vw - 2rem))",
          margin: 0,
          padding: "10px 12px",
          borderRadius: 14,
          border: "1px solid #ffffff24",
          backgroundColor: "#080808ee",
          color: "white",
          fontSize: 13,
          lineHeight: 1.4,
          boxShadow: "0 8px 24px #0008",
          pointerEvents: "none",
        }}
      >
        {mensaje}
      </p>

      <Link
        href={`/salas/${salaId}/cartelera?${filtros}`}
        prefetch={false}
        aria-label={`${mensaje}. Abrir ficha.`}
        title={mensaje}
        className="cineduo-actividad-circulo focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        style={{
          position: "relative",
          display: "block",
          width: 64,
          height: 64,
          borderRadius: "50%",
          border: "2px solid #ff4354",
          backgroundColor: "#080808",
          boxShadow: "0 4px 24px #000a, 0 0 18px #ff435433",
        }}
      >
        <span
          style={{
            position: "absolute",
            inset: 2,
            overflow: "hidden",
            borderRadius: "50%",
          }}
        >
          {viendo.poster ? (
            <Image
              src={`https://image.tmdb.org/t/p/w185${viendo.poster}`}
              alt=""
              width={64}
              height={64}
              unoptimized
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          ) : (
            <span
              aria-hidden="true"
              style={{
                display: "grid",
                height: "100%",
                placeItems: "center",
                color: "#ff4354",
                fontSize: 28,
              }}
            >
              ♥
            </span>
          )}
        </span>

        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            right: 0,
            bottom: 0,
            width: 12,
            height: 12,
            borderRadius: "50%",
            border: "2px solid #080808",
            backgroundColor: "#ff4354",
          }}
        />
      </Link>
    </div>,
    document.body,
  );
}
