"use server";

import { JUEGOS_DISPONIBLES } from "@/lib/retos";
import { contextoFavoritos } from "@/lib/favoritos";
import { obtenerFichaCompartida } from "@/lib/tmdb/cartelera";
import { getSupabase } from "@/lib/supabase/server";

export type ResultadoReto = { error: string; id?: string };

export async function crearReto(form: FormData): Promise<ResultadoReto> {
  const salaId = String(form.get("sala") ?? "");
  const tipo = form.get("tipo");
  const modo = form.get("modo");
  const id = Number(form.get("titulo"));
  if (
    (tipo !== "movie" && tipo !== "tv") ||
    (modo !== "partner" && modo !== "roulette") ||
    !Number.isSafeInteger(id) ||
    id < 1 ||
    id > 2147483647
  ) {
    return { error: "Revisa el título e inténtalo otra vez." };
  }

  const { supabase, sala } = await contextoFavoritos(salaId);
  try {
    const { data: preferencias, error: errorPreferencias } = await supabase
      .from("room_preferences")
      .select("user_id, country_code, provider_ids, is_ready")
      .eq("room_id", salaId);
    if (errorPreferencias) throw errorPreferencias;
    const anfitrion = preferencias.find(
      (fila) => fila.user_id === sala.owner_id,
    );
    const invitado = preferencias.find(
      (fila) => fila.user_id === sala.guest_id,
    );
    if (!anfitrion?.is_ready || !invitado?.is_ready) {
      return {
        error: "Ambos deben guardar sus plataformas antes de enviar un reto.",
      };
    }
    const ficha = await obtenerFichaCompartida(anfitrion, invitado, tipo, id);
    if (!ficha)
      return { error: "Este título ya no aparece disponible para los dos." };
    const { data, error } = await supabase.rpc("cineduo_crear_reto", {
      p_room_id: salaId,
      p_media_type: tipo,
      p_tmdb_id: id,
      p_title: ficha.titulo,
      p_poster_path: ficha.poster,
      p_mode: modo,
    });
    if (error) {
      console.error("No se pudo crear el reto:", error.code, error.message);
      return {
        error:
          error.code === "P0001"
            ? error.message
            : "No pudimos enviar el reto. Inténtalo otra vez.",
      };
    }
    return { error: "", id: data as string };
  } catch (error) {
    console.error("No se pudo preparar el reto:", error);
    return { error: "No pudimos preparar el reto. Inténtalo otra vez." };
  }
}

export async function responderReto(form: FormData): Promise<ResultadoReto> {
  const id = String(form.get("reto") ?? "");
  const accion = String(form.get("accion") ?? "");
  if (
    !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) ||
    !["accept", "reject", "cancel"].includes(accion)
  ) {
    return { error: "Revisa el reto e inténtalo otra vez." };
  }
  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Inicia sesión para responder el reto." };
  try {
    const { error } = await supabase.rpc("cineduo_responder_reto", {
      p_reto_id: id,
      p_accion: accion,
    });
    if (error) {
      console.error("No se pudo responder el reto:", error.code, error.message);
      return {
        error:
          error.code === "P0001"
            ? error.message
            : "No pudimos guardar tu respuesta. Inténtalo otra vez.",
      };
    }
    return { error: "", id };
  } catch (error) {
    console.error("No se pudo guardar la respuesta:", error);
    return { error: "No pudimos confirmar tu respuesta. Inténtalo otra vez." };
  }
}

export async function elegirJuegoReto(form: FormData): Promise<ResultadoReto> {
  const id = String(form.get("reto") ?? "");
  const juego = String(form.get("juego") ?? "");
  if (
    !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) ||
    !JUEGOS_DISPONIBLES.some((opcion) => opcion.id === juego)
  ) {
    return { error: "Elige uno de los juegos disponibles." };
  }
  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Inicia sesión para elegir el juego." };
  try {
    const { error } = await supabase.rpc("cineduo_seleccion_reto", {
      p_reto_id: id,
      p_accion: "choose",
      p_juego: juego,
    });
    if (error) {
      console.error("No se pudo elegir el juego:", error.code, error.message);
      return {
        error:
          error.code === "P0001"
            ? error.message
            : "No pudimos guardar el juego. Inténtalo otra vez.",
      };
    }
    return { error: "", id };
  } catch (error) {
    console.error("No se pudo confirmar el juego:", error);
    return { error: "No pudimos confirmar la elección. Inténtalo otra vez." };
  }
}
