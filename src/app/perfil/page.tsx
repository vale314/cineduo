import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSupabase } from "@/lib/supabase/server";
import MenuCuenta from "../components/menu-cuenta";
import { obtenerInicioCartelera } from "@/lib/supabase/inicio-cartelera";
import Loading from "../loading";

type Props = {
  searchParams: Promise<{
    editar?: string;
    error?: string;
    guardado?: string;
    sala?: string;
  }>;
};

const PAISES = [
  { codigo: "MX", nombre: "México" },
  { codigo: "US", nombre: "Estados Unidos" },
] as const;

function validarSalaId(valor: unknown) {
  return typeof valor === "string" &&
    /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(valor)
    ? valor
    : null;
}

async function guardarPerfil(form: FormData) {
  "use server";

  const editando = form.get("editar") === "1";
  const salaId = validarSalaId(form.get("sala"));
  const salaParam = salaId ? `sala=${salaId}&` : "";
  const prefijo = editando ? `editar=1&${salaParam}` : "";
  const nombreIngresado = form.get("nombre");
  const nombre =
    typeof nombreIngresado === "string" ? nombreIngresado.trim() : "";
  const pais = form.get("pais");

  if (!nombre || nombre.length > 50 || (pais !== "MX" && pais !== "US")) {
    redirect(`/perfil?${prefijo}error=datos`);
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
    console.error("No se pudo guardar el perfil:", error.code);
    redirect(`/perfil?${prefijo}error=guardar`);
  }

  revalidatePath("/perfil");
  revalidatePath("/salas");

  redirect(editando ? `/perfil?${prefijo}guardado=1` : "/salas");
}

export default function PerfilPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <ContenidoPerfil {...props} />
    </Suspense>
  );
}

async function ContenidoPerfil({ searchParams }: Props) {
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

  const query = await searchParams;
  const salaId = validarSalaId(query.sala);
  const inicio = await obtenerInicioCartelera(supabase, salaId);
  if (perfil && query.editar !== "1") redirect("/salas");

  return (
    <main className="relative isolate min-h-dvh bg-black px-5 py-8 text-white sm:px-8 sm:py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96"
        style={{
          backgroundImage:
            "radial-gradient(ellipse at 45% 0%, #580b17 0%, #280408 34%, transparent 75%)",
        }}
      />

      <div className="mx-auto w-full max-w-md">
        <header className="flex items-center justify-between gap-4">
          <Link
            href={inicio}
            aria-label="CineDuo, inicio"
            className="rounded-md text-2xl font-extrabold tracking-[-0.07em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff6474]"
          >
            Cine<span className="text-[#ff4354]">Duo</span>
          </Link>
          <MenuCuenta />
        </header>

        <h1 className="mt-8 text-4xl font-extrabold tracking-tight sm:text-5xl">
          {perfil ? "Mi perfil" : "Crea tu perfil"}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-zinc-300">
          Tu país determina el catálogo que usa CineDuo al elegir plataformas.
        </p>

        <form action={guardarPerfil} className="mt-7 space-y-6">
          {salaId && <input type="hidden" name="sala" value={salaId} />}
          {perfil && <input type="hidden" name="editar" value="1" />}

          <label className="block">
            <span className="text-sm font-semibold">Tu nombre</span>
            <input
              name="nombre"
              autoComplete="nickname"
              defaultValue={perfil?.display_name ?? ""}
              placeholder="Nombre o apodo"
              maxLength={50}
              required
              className="mt-2 min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-base text-white placeholder:text-zinc-500 focus:border-[#ff4354] focus:outline-none"
            />
          </label>

          <fieldset>
            <legend className="text-sm font-semibold">
              ¿En qué país ves streaming?
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {PAISES.map(({ codigo, nombre }) => (
                <label
                  key={codigo}
                  className="flex min-h-14 cursor-pointer items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-3 text-sm font-medium has-checked:border-[#ff4354] has-checked:bg-[#24090e] has-focus-visible:outline-2 has-focus-visible:outline-[#ff6474]"
                >
                  <input
                    type="radio"
                    name="pais"
                    value={codigo}
                    defaultChecked={perfil?.country_code === codigo}
                    required
                    className="size-4 shrink-0 accent-[#ff4354]"
                  />
                  {nombre}
                </label>
              ))}
            </div>
          </fieldset>

          {query.error && (
            <p role="alert" className="text-sm text-red-200">
              {query.error === "datos"
                ? "Escribe tu nombre y elige un país."
                : "No pudimos guardar tu perfil. Inténtalo otra vez."}
            </p>
          )}

          {query.guardado === "1" && (
            <p role="status" className="text-sm font-medium text-zinc-200">
              Perfil guardado.
            </p>
          )}

          <button
            type="submit"
            className="min-h-14 w-full rounded-[14px] border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-5 py-3 font-bold text-white shadow-[0_10px_28px_#e11d3538] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-safe:transition-transform motion-safe:active:scale-[0.98]"
          >
            {perfil ? "Guardar cambios" : "Guardar y continuar"}
          </button>
        </form>
      </div>
    </main>
  );
}
