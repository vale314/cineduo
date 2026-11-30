export const LETRAS_PALABRA = Array.from("ABCDEFGHIJKLMNÑOPQRSTUVWXYZ");

export type IntentoPalabra = {
  user_id: string;
  kind: "letter" | "word";
  guess: string;
  correct: boolean;
};

export type EstadoPalabra = {
  version: 1;
  round: number;
  target: 2;
  mask: (string | null)[];
  clue: string;
  category: string;
  letters: string[];
  history: IntentoPalabra[];
  scores: Record<string, number>;
  turn_user_id: string;
  round_winner_id: string | null;
  solution: string | null;
  advance_at: string | null;
};

export function normalizarPalabra(texto: string) {
  return texto
    .normalize("NFC")
    .trim()
    .toLocaleUpperCase("es-MX")
    .replace(
      /[ÁÉÍÓÚÜ]/g,
      (letra) => ({ Á: "A", É: "E", Í: "I", Ó: "O", Ú: "U", Ü: "U" })[letra]!,
    )
    .replace(/\s+/g, " ");
}

export function esEstadoPalabra(dato: unknown): dato is EstadoPalabra {
  if (!dato || typeof dato !== "object") return false;
  const e = dato as EstadoPalabra;
  return (
    e.version === 1 &&
    e.target === 2 &&
    Number.isInteger(e.round) &&
    e.round >= 1 &&
    e.round <= 3 &&
    Array.isArray(e.mask) &&
    e.mask.length >= 3 &&
    e.mask.length <= 40 &&
    e.mask.every(
      (l) => l === null || (typeof l === "string" && /^[A-ZÑÁÉÍÓÚÜ ]$/.test(l)),
    ) &&
    typeof e.clue === "string" &&
    typeof e.category === "string" &&
    Array.isArray(e.letters) &&
    e.letters.every((l) => typeof l === "string" && /^[A-ZÑ]$/.test(l)) &&
    Array.isArray(e.history) &&
    e.history.length <= 6 &&
    e.history.every(
      (i) =>
        i &&
        typeof i.user_id === "string" &&
        ["letter", "word"].includes(i.kind) &&
        typeof i.guess === "string" &&
        typeof i.correct === "boolean",
    ) &&
    e.scores !== null &&
    typeof e.scores === "object" &&
    Object.values(e.scores).every(
      (s) => Number.isInteger(s) && s >= 0 && s <= 2,
    ) &&
    typeof e.turn_user_id === "string" &&
    (e.round_winner_id === null || typeof e.round_winner_id === "string") &&
    (e.solution === null || typeof e.solution === "string") &&
    (e.advance_at === null || typeof e.advance_at === "string")
  );
}
