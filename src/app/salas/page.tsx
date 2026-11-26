import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { Suspense } from "react";
import Loading from "../loading";

export default function SalasPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ContenidoSalas />
    </Suspense>
  );
}

async function ContenidoSalas() {
  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil, error } = await supabase
    .from("profiles")
    .select("display_name, country_code")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw new Error("No se pudo cargar tu perfil.");
  if (!perfil) redirect("/perfil");

  const pais = perfil.country_code === "MX" ? "México" : "Estados Unidos";

  return (
    <main className="min-h-dvh bg-[#151319] px-6 py-16 text-white">
      <div className="mx-auto max-w-sm">
        <p className="font-semibold text-[#ff907e]">CineDuo</p>
        <h1 className="mt-6 text-4xl font-bold">Mis salas</h1>
        <p className="mt-3 text-zinc-300">
          Hola, {perfil.display_name}. Tu catálogo es el de {pais}.
        </p>
        <p className="mt-10 text-zinc-400">Todavía no tienes salas.</p>
      </div>
    </main>
  );
}
