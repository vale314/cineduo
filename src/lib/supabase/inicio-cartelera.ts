import "server-only";

import type { getSupabase } from "./server";

export async function obtenerInicioCartelera(
  supabase: Awaited<ReturnType<typeof getSupabase>>,
  salaPreferida?: string | null,
) {
  const { data: salas, error } = await supabase
    .from("rooms")
    .select("id, owner_id, guest_id, room_preferences(user_id, is_ready)")
    .is("redirect_room_id", null)
    .not("guest_id", "is", null)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("No se pudo encontrar la cartelera:", error.code);
    return "/salas";
  }

  const listas = salas.filter((sala) => {
    const listos = new Set(
      sala.room_preferences
        .filter((preferencia) => preferencia.is_ready)
        .map((preferencia) => preferencia.user_id),
    );

    return (
      sala.guest_id !== null &&
      listos.has(sala.owner_id) &&
      listos.has(sala.guest_id)
    );
  });

  const sala = listas.find((item) => item.id === salaPreferida) ?? listas[0];

  return sala ? `/salas/${sala.id}/cartelera` : "/salas";
}
