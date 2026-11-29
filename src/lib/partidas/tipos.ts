export type ResultadoPartida =
  | { tipo: "victoria"; ganadorId: string }
  | { tipo: "empate" }
  | { tipo: "cancelada"; canceladaPor: string | null };

export type EstadoPartida =
  "preparing" | "countdown" | "playing" | "finished" | "cancelled";

export type Partida = {
  id: string;
  challenge_id: string;
  room_id: string;
  game_key: string;
  status: EstadoPartida;
  revision: number;
  state: unknown;
  sender_ready: boolean;
  recipient_ready: boolean;
  starts_at: string | null;
  wake_at: string | null;
  winner_id: string | null;
  cancelled_by: string | null;
  sender_ack_at: string | null;
  recipient_ack_at: string | null;
  finished_at: string | null;
};

export type RespuestaPartida = {
  partida: Partida | null;
  server_now: string;
  desactualizado?: boolean;
};

export type AccionJuego = { accion: string; datos: Record<string, unknown> };

export type PropsJuego<T> = {
  estado: T;
  usuarioId: string;
  bloqueado: boolean;
  enviar: (accion: AccionJuego) => Promise<void>;
};

export function resultadoPartida(partida: Partida): ResultadoPartida | null {
  if (partida.status === "cancelled")
    return { tipo: "cancelada", canceladaPor: partida.cancelled_by };
  if (partida.status !== "finished") return null;
  return partida.winner_id
    ? { tipo: "victoria", ganadorId: partida.winner_id }
    : { tipo: "empate" };
}

export function avisarCambioPartida(
  salaId: string,
  retoId: string,
  partida?: Partida,
) {
  window.dispatchEvent(
    new CustomEvent("cineduo-partida-cambiada", {
      detail: { salaId, retoId, partida },
    }),
  );
}
