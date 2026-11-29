export type EstadoMemorama = {
  version: 1;
  round: number;
  symbols: (number | null)[];
  found: number[];
  open: number[];
  scores: Record<string, number>;
  turn_user_id: string;
  resolve_at: string | null;
};

export const SIMBOLOS_MEMORAMA = [
  "🍿",
  "🎬",
  "🎟️",
  "🎥",
  "⭐",
  "🎭",
  "🏆",
  "❤️",
] as const;

export function esEstadoMemorama(dato: unknown): dato is EstadoMemorama {
  if (!dato || typeof dato !== "object") return false;
  const e = dato as EstadoMemorama;
  return (
    e.version === 1 &&
    Array.isArray(e.symbols) &&
    [6, 16].includes(e.symbols.length) &&
    e.symbols.every(
      (s) =>
        s === null ||
        (Number.isInteger(s) && s >= 0 && s < SIMBOLOS_MEMORAMA.length),
    ) &&
    Array.isArray(e.found) &&
    Array.isArray(e.open) &&
    [...e.found, ...e.open].every(
      (i) => Number.isInteger(i) && i >= 0 && i < e.symbols.length,
    ) &&
    typeof e.turn_user_id === "string" &&
    typeof e.scores === "object" &&
    e.scores !== null &&
    Object.values(e.scores).every((p) => Number.isInteger(p) && p >= 0) &&
    Number.isInteger(e.round) &&
    (e.resolve_at === null || typeof e.resolve_at === "string")
  );
}
