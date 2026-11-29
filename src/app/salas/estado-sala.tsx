"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type RetoSala } from "@/lib/retos";
import { avisarCambioPartida, type Partida } from "@/lib/partidas/tipos";
import BurbujaSala from "./[salaId]/retos/burbuja-sala";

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

  const [reto, setReto] = useState<RetoSala | null>(null);
  const [desfaseServidor, setDesfaseServidor] = useState(0);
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
    let consultaReto = 0;

    let canal: ReturnType<typeof supabase.channel> | undefined;

    async function cargarReto() {
      const version = ++consultaReto;
      try {
        const inicio = Date.now();
        const { data, error } = await supabase.rpc("cineduo_estado_reto", {
          p_room_id: salaId,
        });
        const fin = Date.now();
        if (!activo || version !== consultaReto) return;
        if (error) {
          console.error(
            "No se pudo cargar el reto:",
            error.code,
            error.message,
          );
          return;
        }
        const estado = data as { reto: RetoSala | null; server_now: string };
        const horaServidor = Date.parse(estado.server_now);
        if (Number.isFinite(horaServidor))
          setDesfaseServidor(horaServidor - (inicio + fin) / 2);
        setReto(estado.reto);
      } catch (error) {
        if (activo) console.error("No se pudo consultar el reto:", error);
      }
    }

    function alCambiarReto(evento: Event) {
      if (evento instanceof CustomEvent && evento.detail === salaId)
        void cargarReto();
    }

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
      if (!document.hidden) void cargarReto();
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
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "room_challenges",
            filter: `room_id=eq.${salaId}`,
          },
          () => {
            void cargarReto();
          },
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "room_games",
            filter: `room_id=eq.${salaId}`,
          },
          (evento) => {
            const partida = evento.new as Partida;
            if (partida.challenge_id)
              avisarCambioPartida(salaId, partida.challenge_id, partida);
            if (partida.status === "finished" || partida.status === "cancelled")
              void cargarReto();
          },
        )
        .on("presence", { event: "sync" }, actualizarActividad)
        .subscribe((estado) => {
          if (!activo) return;

          conectado = estado === "SUBSCRIBED";

          if (conectado) {
            ultimoDato = "";
            publicarActividad();
            void cargarReto();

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
      if (!document.hidden && conectado) void cargarReto();
      publicarActividad();
      actualizarActividad();
    }, 15000);

    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    window.addEventListener("pageshow", alCambiarVisibilidad);
    window.addEventListener("cineduo-reto-cambiado", alCambiarReto);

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
      window.removeEventListener("cineduo-reto-cambiado", alCambiarReto);

      if (canal) {
        void supabase.removeChannel(canal);
      }
    };
  }, [router, salaId, usuarioId, sincronizarSelecciones]);

  const actividadActual =
    actividad?.sala === salaId && actividad.titulo
      ? { nombre: actividad.nombre, titulo: actividad.titulo }
      : null;

  return (
    <BurbujaSala
      salaId={salaId}
      usuarioId={usuarioId}
      desfaseServidor={desfaseServidor}
      actividad={actividadActual}
      reto={reto?.room_id === salaId ? reto : null}
    />
  );
}
