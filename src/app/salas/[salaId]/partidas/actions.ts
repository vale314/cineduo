"use server";

import { getSupabase } from "@/lib/supabase/server";
import { obtenerFichaCompartida } from "@/lib/tmdb/cartelera";

export type DisponibilidadFinal = {
  tu: string[];
  pareja: string[];
  mensaje: string;
};

export async function obtenerDisponibilidadFinal(
  retoId: string,
): Promise<DisponibilidadFinal> {
  const vacio = {
    tu: [],
    pareja: [],
    mensaje: "Puedes revisar la disponibilidad en la ficha.",
  };
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(retoId)) return vacio;
  try {
    const supabase = await getSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return vacio;
    const { data: reto } = await supabase
      .from("room_challenges")
      .select("room_id, sender_id, recipient_id, media_type, tmdb_id")
      .eq("id", retoId)
      .maybeSingle();
    if (!reto || ![reto.sender_id, reto.recipient_id].includes(user.id))
      return vacio;
    const { data: partida } = await supabase
      .from("room_games")
      .select("status, winner_id")
      .eq("challenge_id", retoId)
      .maybeSingle();
    if (partida?.status !== "finished" || partida.winner_id !== reto.sender_id)
      return vacio;
    const { data: preferencias } = await supabase
      .from("room_preferences")
      .select("user_id, country_code, provider_ids")
      .eq("room_id", reto.room_id);
    const tu = preferencias?.find((fila) => fila.user_id === user.id);
    const parejaId =
      reto.sender_id === user.id ? reto.recipient_id : reto.sender_id;
    const pareja = preferencias?.find((fila) => fila.user_id === parejaId);
    if (!tu || !pareja) return vacio;
    const ficha = await obtenerFichaCompartida(
      tu,
      pareja,
      reto.media_type,
      reto.tmdb_id,
    );
    if (!ficha)
      return {
        ...vacio,
        mensaje: "La disponibilidad pudo cambiar. Revísenla antes de empezar.",
      };
    return {
      tu: ficha.plataformasAnfitrion.map((p) => p.provider_name),
      pareja: ficha.plataformasInvitado.map((p) => p.provider_name),
      mensaje: "",
    };
  } catch {
    return vacio;
  }
}
