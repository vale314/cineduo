"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { obtenerPlataformas } from "@/lib/tmdb/providers";

export async function crearSala() {
  const db = await getSupabase();
  const { data, error } = await db.rpc("create_room");
  if (error) {
    if (error.message === "CINEDUO_ROOM_LIMIT_TOTAL") {
      redirect("/salas?error=limite_salas");
    }
    if (error.message === "CINEDUO_ROOM_LIMIT_PENDING") {
      redirect("/salas?error=limite_pendientes");
    }
    if (error.code === "28000") redirect("/login");
    console.error("No se pudo crear la sala:", error.code);
    redirect("/salas?error=crear");
  }
  if (!data) redirect("/salas?error=crear");
  revalidatePath("/salas");
  redirect("/salas?sala=" + data);
}

export async function entrar(form: FormData) {
  const code = String(form.get("codigo") ?? "")
    .trim()
    .toUpperCase();
  if (!/^[0-9A-F]{12}$/.test(code)) redirect("/salas?error=codigo");
  const db = await getSupabase();
  const { data, error } = await db.rpc("join_room", { code });
  if (error) redirect("/salas?error=conexion");
  (await cookies()).delete("cine_invite");
  if (!data) redirect("/salas?error=codigo");
  redirect("/salas?sala=" + data);
}

export async function guardarPlataformas(form: FormData) {
  const salaId = String(form.get("sala") ?? "");

  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(salaId)) {
    redirect("/salas");
  }

  const destino = `/salas?sala=${salaId}`;
  const ids = [...new Set(form.getAll("plataformas").map(Number))];

  if (
    ids.length === 0 ||
    ids.some((id) => !Number.isSafeInteger(id) || id <= 0)
  ) {
    redirect(`${destino}&error=seleccion`);
  }

  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: sala, error: errorSala } = await supabase
    .from("rooms")
    .select("guest_id")
    .eq("id", salaId)
    .maybeSingle();

  if (errorSala || !sala?.guest_id) redirect("/salas");

  const { data: perfil, error: errorPerfil } = await supabase
    .from("profiles")
    .select("country_code")
    .eq("id", user.id)
    .maybeSingle();

  if (errorPerfil) redirect(`${destino}&error=guardar`);
  if (!perfil) redirect("/perfil");

  const pais = perfil.country_code;
  if (pais !== "MX" && pais !== "US") redirect(`${destino}&error=guardar`);

  const plataformas = await obtenerPlataformas(pais).catch(() => null);
  if (!plataformas) redirect(`${destino}&error=guardar`);

  const disponibles = new Set(plataformas.map((plataforma) => plataforma.id));

  if (ids.some((id) => !disponibles.has(id))) {
    redirect(`${destino}&error=seleccion`);
  }

  const { error } = await supabase.from("room_preferences").upsert(
    {
      room_id: salaId,
      user_id: user.id,
      country_code: pais,
      provider_ids: ids,
      is_ready: true,
    },
    { onConflict: "room_id,user_id" },
  );

  if (error) {
    console.error("No se pudo guardar la selección:", error.code);
    redirect(`${destino}&error=guardar`);
  }

  revalidatePath("/salas");
  redirect(destino);
}

export async function regresarASeleccion(form: FormData) {
  const salaId = String(form.get("sala") ?? "");

  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(salaId)) {
    redirect("/salas");
  }

  const destino = `/salas?sala=${salaId}`;
  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { error } = await supabase
    .from("room_preferences")
    .update({ is_ready: false })
    .eq("room_id", salaId)
    .eq("user_id", user.id);

  if (error) {
    console.error("No se pudo volver a la selección:", error.code);
    redirect(`${destino}&error=regresar`);
  }

  revalidatePath("/salas");
  redirect(destino);
}


export type ResultadoBorrarSala =
  | { ok: true }
  | { ok: false; error: "sesion" | "no_disponible" | "borrar" };

export async function borrarSalaPendiente(
  form: FormData,
): Promise<ResultadoBorrarSala> {
  const salaId = form.get("sala");
  if (
    typeof salaId !== "string" ||
    !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(salaId)
  ) {
    return { ok: false, error: "no_disponible" };
  }

  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "sesion" };

  const { data, error } = await supabase.rpc("delete_pending_room", {
    p_room_id: salaId,
  });

  if (error) {
    console.error("No se pudo borrar la sala pendiente:", error.code);
    return {
      ok: false,
      error: error.code === "28000" ? "sesion" : "borrar",
    };
  }

  if (data !== true) return { ok: false, error: "no_disponible" };

  revalidatePath("/salas");
  return { ok: true };
}
