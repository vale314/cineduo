"use server";

import { revalidatePath } from "next/cache";
import { contextoFavoritos } from "@/lib/favoritos";
import { obtenerTituloParaLista } from "@/lib/tmdb/cartelera";

export type ResultadoFavorito = { error: string; mensaje: string };

export async function modificarFavorito(
  _anterior: ResultadoFavorito,
  form: FormData,
): Promise<ResultadoFavorito> {
  const salaId = String(form.get("sala") ?? "");
  const tipo = form.get("tipo");
  const id = Number(form.get("titulo"));
  const accion = String(form.get("accion") ?? "");
  const rating = accion === "calificar" ? Number(form.get("rating")) : null;

  if (
    (tipo !== "movie" && tipo !== "tv") ||
    !Number.isSafeInteger(id) ||
    id < 1 ||
    id > 2147483647 ||
    !["agregar", "quitar", "visto", "pendiente", "calificar"].includes(
      accion,
    ) ||
    (accion === "calificar" &&
      (!Number.isInteger(rating) || rating! < 1 || rating! > 5))
  ) {
    return { error: "Revisa los datos e inténtalo otra vez.", mensaje: "" };
  }

  // La autorización se realiza antes de consultar TMDB y también dentro de la función SQL.
  const { supabase } = await contextoFavoritos(salaId);
  try {
    const titulo =
      accion === "agregar" ? await obtenerTituloParaLista(tipo, id) : null;
    const { error } = await supabase.rpc("cineduo_modificar_favorito", {
      p_room_id: salaId,
      p_media_type: tipo,
      p_tmdb_id: id,
      p_accion: accion,
      p_title: titulo?.titulo ?? null,
      p_poster_path: titulo?.poster ?? null,
      p_rating: rating,
    });
    if (error) {
      console.error("Error al modificar favoritos:", error.code, error.message);
      return {
        error: "No pudimos guardar el cambio. Recarga e inténtalo otra vez.",
        mensaje: "",
      };
    }
  } catch (error) {
    console.error("Error al guardar el título:", error);
    return {
      error: "No pudimos cargar el título para guardarlo. Inténtalo otra vez.",
      mensaje: "",
    };
  }

  revalidatePath(`/salas/${salaId}/favoritos`);
  revalidatePath(`/salas/${salaId}/cartelera`);
  return {
    error: "",
    mensaje:
      accion === "calificar" ? "Calificación guardada." : "Cambio guardado.",
  };
}

export async function guardarVistaConCalificacion(
  form: FormData,
): Promise<ResultadoFavorito> {
  const salaId = String(form.get("sala") ?? "");
  const tipo = form.get("tipo");
  const id = Number(form.get("titulo"));
  const rating = Number(form.get("rating"));

  if (
    (tipo !== "movie" && tipo !== "tv") ||
    !Number.isSafeInteger(id) ||
    id < 1 ||
    id > 2147483647 ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    return { error: "Selecciona de 1 a 5 estrellas.", mensaje: "" };
  }

  const { supabase } = await contextoFavoritos(salaId);
  const parametros = {
    p_room_id: salaId,
    p_media_type: tipo,
    p_tmdb_id: id,
  };

  try {
    const { error: errorVista } = await supabase.rpc(
      "cineduo_modificar_favorito",
      {
        ...parametros,
        p_accion: "visto",
      },
    );
    if (errorVista) {
      console.error(
        "Error al marcar como vista:",
        errorVista.code,
        errorVista.message,
      );
      return {
        error: "No pudimos marcarla como vista. Inténtalo otra vez.",
        mensaje: "",
      };
    }

    const { error: errorNota } = await supabase.rpc(
      "cineduo_modificar_favorito",
      {
        ...parametros,
        p_accion: "calificar",
        p_rating: rating,
      },
    );
    if (errorNota) {
      console.error(
        "Error al guardar la calificación:",
        errorNota.code,
        errorNota.message,
      );
      return {
        error:
          "Ya está marcada como vista. Falta guardar tu calificación. Pulsa Listo para reintentar.",
        mensaje: "",
      };
    }
  } catch (error) {
    console.error("Error al confirmar la película vista:", error);
    return {
      error: "No pudimos confirmar el guardado. Pulsa Listo para reintentar.",
      mensaje: "",
    };
  }

  // La ventana solicita los datos actualizados después de terminar la animación de cierre.
  return { error: "", mensaje: "Película y calificación guardadas." };
}
