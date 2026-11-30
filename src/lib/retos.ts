export const JUEGOS_RETO = [
  { id: "memorama", nombre: "Memorama", icono: "🧠", disponible: true },
  {
    id: "palabra",
    nombre: "Adivina la palabra",
    icono: "🔤",
    disponible: true,
  },
  {
    id: "asientos",
    nombre: "Asiento explosivo",
    icono: "🪑",
    disponible: true,
  },
] as const;

export const JUEGOS_DISPONIBLES = JUEGOS_RETO.filter(
  (juego) => juego.disponible,
);

export type JuegoId = (typeof JUEGOS_RETO)[number]["id"];
export type ModoReto = "partner" | "roulette";

export type RetoSala = {
  id: string;
  room_id: string;
  sender_id: string;
  recipient_id: string;
  sender_name: string;
  recipient_name: string;
  media_type: "movie" | "tv";
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  status: "pending" | "accepted" | "rejected" | "cancelled" | "finished";
  selection_mode: ModoReto;
  selected_game: JuegoId | null;
  sender_ready_at: string | null;
  recipient_ready_at: string | null;
  roulette_slot: number | null;
  roulette_sector_count?: number;
  roulette_game_keys?: JuegoId[] | null;
  roulette_starts_at: string | null;
  roulette_ends_at: string | null;
  created_at: string;
  updated_at: string;
};

export const COLUMNAS_RETOS =
  "id, room_id, sender_id, recipient_id, sender_name, recipient_name, media_type, tmdb_id, title, poster_path, status, selection_mode, selected_game, sender_ready_at, recipient_ready_at, roulette_slot, roulette_sector_count, roulette_game_keys, roulette_starts_at, roulette_ends_at, created_at, updated_at";

export function avisarCambioReto(salaId: string) {
  window.dispatchEvent(
    new CustomEvent("cineduo-reto-cambiado", { detail: salaId }),
  );
}

export function abrirReto(salaId: string, retoId: string) {
  window.dispatchEvent(
    new CustomEvent("cineduo-abrir-reto", {
      detail: { salaId, retoId },
    }),
  );
}
