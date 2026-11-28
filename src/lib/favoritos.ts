import "server-only";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";

export type TipoFavorito = "movie" | "tv";
export type Favorito = {
  id: string;
  room_id: string;
  media_type: TipoFavorito;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  added_by: string | null;
  created_at: string;
  watched_at: string | null;
  room_title_ratings: { user_id: string; rating: number }[];
};
export type Participante = { user_id: string; display_name: string };

export const COLUMNAS_FAVORITOS =
  "id, room_id, media_type, tmdb_id, title, poster_path, added_by, created_at, watched_at, room_title_ratings(user_id, rating)";

export async function contextoFavoritos(salaId: string) {
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(salaId)) {
    redirect("/salas");
  }
  const supabase = await getSupabase();
  const {
    data: { user },
    error: errorUsuario,
  } = await supabase.auth.getUser();
  if (errorUsuario || !user) redirect("/login");

  const { data: sala, error } = await supabase
    .from("rooms")
    .select("owner_id, guest_id, redirect_room_id")
    .eq("id", salaId)
    .maybeSingle();
  if (error) throw new Error("No se pudo cargar la sala.");
  if (!sala || (sala.owner_id !== user.id && sala.guest_id !== user.id)) {
    redirect("/salas");
  }
  if (sala.redirect_room_id)
    redirect(`/salas/${sala.redirect_room_id}/favoritos`);
  if (!sala.guest_id) redirect(`/salas?sala=${salaId}`);

  return { supabase, user, sala };
}

export async function nombresFavoritos(
  salaId: string,
  supabase: Awaited<ReturnType<typeof getSupabase>>,
) {
  const { data, error } = await supabase.rpc("cineduo_nombres_favoritos", {
    p_room_id: salaId,
  });
  if (error) throw new Error("No se pudieron cargar los nombres de la sala.");
  return (data ?? []) as Participante[];
}
