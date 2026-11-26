import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";

async function guardarPerfil(form: FormData) {
  "use server";

  const nombre = String(form.get("nombre") ?? "").trim();
  const pais = String(form.get("pais") ?? "");

  if (!nombre || nombre.length > 50 || !["MX", "US"].includes(pais)) {
    redirect("/perfil?error=datos");
  }

  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    display_name: nombre,
    country_code: pais,
  });

  if (error) {
    console.error("Error al guardar el perfil:", error.code);
    redirect("/perfil?error=guardar");
  }

  redirect("/salas");
}

export default async function PerfilPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw new Error("No se pudo consultar el perfil.");
  if (perfil) redirect("/salas");

  const { error: aviso } = await searchParams;

  return (
    <main className="min-h-dvh bg-[#151319] px-6 py-16 text-white">
      <div className="mx-auto max-w-sm">
        <p className="font-semibold text-[#ff907e]">CineDuo</p>
        <h1 className="mt-6 text-4xl font-bold">Crea tu perfil</h1>

        <form action={guardarPerfil} className="mt-8 space-y-7">
          <label className="block">
            <span className="font-medium">¿Cómo te llamas?</span>
            <input
              name="nombre"
              autoComplete="given-name"
              maxLength={50}
              required
              placeholder="Tu nombre o apodo"
              className="mt-2 w-full rounded-xl border border-zinc-600 bg-zinc-900 px-4 py-3 text-base"
            />
          </label>

          <fieldset>
            <legend className="font-medium">¿En qué país ves streaming?</legend>
            <p className="mt-1 text-sm text-zinc-400">
              Usaremos el catálogo de ese país para encontrar coincidencias.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-3">
              {[
                ["MX", "México"],
                ["US", "Estados Unidos"],
              ].map(([codigo, etiqueta]) => (
                <label
                  key={codigo}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border
                             border-zinc-600 px-3 py-4 has-checked:border-[#ff907e]
                             has-focus-visible:outline-2"
                >
                  <input
                    type="radio"
                    name="pais"
                    value={codigo}
                    required
                    className="accent-[#ff907e]"
                  />
                  {etiqueta}
                </label>
              ))}
            </div>
          </fieldset>

          {aviso && (
            <p role="alert" className="text-sm text-red-300">
              {aviso === "datos"
                ? "Escribe tu nombre y elige un país."
                : "No pudimos guardar tu perfil. Inténtalo otra vez."}
            </p>
          )}

          <button className="w-full rounded-xl bg-[#ff907e] py-4 font-semibold text-zinc-950">
            Guardar y continuar
          </button>
        </form>
      </div>
    </main>
  );
}
