import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSupabase } from "@/lib/supabase/server";
import { nombresFavoritos } from "@/lib/favoritos";
import Loading from "../loading";

export default function ElegirFavoritosPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ElegirSala />
    </Suspense>
  );
}

async function ElegirSala() {
  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase
    .from("rooms")
    .select("id, invite_code")
    .or(`owner_id.eq.${user.id},guest_id.eq.${user.id}`)
    .is("redirect_room_id", null)
    .not("guest_id", "is", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error("No se pudieron cargar tus salas.");
  const salas = data ?? [];
  if (salas.length === 1) redirect(`/salas/${salas[0].id}/favoritos`);
  const opciones = await Promise.all(
    salas.map(async (sala) => ({
      ...sala,
      nombres: await nombresFavoritos(sala.id, supabase),
    })),
  );

  return (
    <main className="min-h-dvh bg-black px-5 py-8 text-white">
      <div className="mx-auto max-w-md">
        <Link
          href="/salas"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-[#ff6474]"
        >
          ← Mis salas
        </Link>
        <h1 className="mt-5 text-3xl font-extrabold">Favoritos</h1>
        <p className="mt-3 text-sm text-zinc-300">
          Elige la colección que quieres abrir.
        </p>
        <div className="mt-6 space-y-3">
          {opciones.map((sala) => (
            <Link
              key={sala.id}
              href={`/salas/${sala.id}/favoritos`}
              className="block rounded-2xl border border-zinc-800 bg-zinc-950 p-4 font-semibold hover:border-[#ff4354]"
            >
              {sala.nombres
                .map((persona) => persona.display_name)
                .join(" & ") || `Sala ${sala.invite_code.slice(-4)}`}
            </Link>
          ))}
          {opciones.length === 0 && (
            <p className="text-sm text-zinc-400">
              Cuando compartas una sala con tu pareja, podrán guardar sus
              favoritos aquí.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
