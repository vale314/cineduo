export type EstadoAsientos = {
  version: 1;
  seats: (null | "safe" | "bomb")[];
  picked_by: (string | null)[];
  turn_user_id: string;
  exploded_index: number | null;
  loser_id: string | null;
  finish_at: string | null;
  last_move: { user_id: string; index: number; safe: boolean } | null;
};

export function nombreAsiento(indice: number) {
  return `${String.fromCharCode(65 + Math.floor(indice / 4))}${(indice % 4) + 1}`;
}

export function esEstadoAsientos(dato: unknown): dato is EstadoAsientos {
  if (!dato || typeof dato !== "object") return false;
  const e = dato as EstadoAsientos;
  return (
    e.version === 1 &&
    Array.isArray(e.seats) &&
    e.seats.length === 12 &&
    e.seats.every((s) => s === null || s === "safe" || s === "bomb") &&
    Array.isArray(e.picked_by) &&
    e.picked_by.length === 12 &&
    e.picked_by.every((id, i) =>
      e.seats[i] === null ? id === null : typeof id === "string",
    ) &&
    typeof e.turn_user_id === "string" &&
    (e.exploded_index === null ||
      (Number.isInteger(e.exploded_index) &&
        e.exploded_index >= 0 &&
        e.exploded_index < 12)) &&
    (e.loser_id === null || typeof e.loser_id === "string") &&
    (e.finish_at === null || typeof e.finish_at === "string") &&
    (e.last_move === null ||
      (typeof e.last_move.user_id === "string" &&
        Number.isInteger(e.last_move.index) &&
        e.last_move.index >= 0 &&
        e.last_move.index < 12 &&
        typeof e.last_move.safe === "boolean"))
  );
}
