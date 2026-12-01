import Link from "next/link";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSupabase } from "@/lib/supabase/server";
import { obtenerInicioCartelera } from "@/lib/supabase/inicio-cartelera";
import {
  COOKIE_IDIOMA,
  DURACION_COOKIE_IDIOMA,
  esIdioma,
} from "@/lib/i18n/config";
import { obtenerContextoIdioma } from "@/lib/i18n/server";
import { obtenerTextos } from "@/lib/i18n/textos";
import MenuCuenta from "../components/menu-cuenta";
import Loading from "../loading";
import FormularioPerfil from "./formulario-perfil";

type Props = {
  searchParams: Promise<{
    editar?: string;
    error?: string;
    guardado?: string;
    sala?: string;
    idioma?: string;
  }>;
};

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
  const nombreIngresado = form.get("nombre");
  const nombre =
    typeof nombreIngresado === "string" ? nombreIngresado.trim() : "";
  const pais = form.get("pais");
  const idioma = form.get("idioma");

  const parametros = new URLSearchParams();
  if (editando) parametros.set("editar", "1");
  if (salaId) parametros.set("sala", salaId);

  function volverConError(error: "datos" | "guardar"): never {
    parametros.set("error", error);
    if (esIdioma(idioma)) parametros.set("idioma", idioma);
    redirect(`/perfil?${parametros.toString()}`);
  }

  if (
    !nombre ||
    nombre.length > 50 ||
    (pais !== "MX" && pais !== "US") ||
    !esIdioma(idioma)
  ) {
    volverConError("datos");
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
    preferred_language: idioma,
  });

  if (error) {
    console.error("No se pudo guardar el perfil:", error.code);
    volverConError("guardar");
  }

  // Solo se actualiza la cookie una vez confirmado el guardado en Supabase.
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_IDIOMA, idioma, {
    path: "/",
    maxAge: DURACION_COOKIE_IDIOMA,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: false,
  });

  revalidatePath("/", "layout");

  if (editando) {
    parametros.set("guardado", "1");
    redirect(`/perfil?${parametros.toString()}`);
  }

  redirect(salaId ? `/salas?sala=${salaId}` : "/salas");
}

export default function PerfilPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <ContenidoPerfil {...props} />
    </Suspense>
  );
}

async function ContenidoPerfil({ searchParams }: Props) {
  const { supabase, user, perfil, errorPerfil, idioma } =
    await obtenerContextoIdioma();

  if (!user) redirect("/login");
  if (errorPerfil) throw new Error("No se pudo cargar tu perfil.");

  const query = await searchParams;
  const salaId = validarSalaId(query.sala);

  if (perfil && query.editar !== "1") redirect("/salas");

  const inicio = await obtenerInicioCartelera(supabase, salaId);
  // Conserva el idioma elegido cuando falla la validación o el guardado.
  const idiomaFormulario = esIdioma(query.idioma) ? query.idioma : idioma;
  const t = obtenerTextos(idiomaFormulario);

  return (
    <main
      lang={idiomaFormulario}
      className="relative isolate min-h-dvh bg-black px-5 py-8 text-white sm:px-8 sm:py-12"
    >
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
            aria-label={t.comun.inicio}
            className="rounded-md text-2xl font-extrabold tracking-[-0.07em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff6474]"
          >
            Cine<span className="text-[#ff4354]">Duo</span>
          </Link>
          <MenuCuenta
            salaId={salaId ?? undefined}
            idioma={idiomaFormulario}
          />
        </header>

        <FormularioPerfil
          key={JSON.stringify([
            idiomaFormulario,
            perfil?.display_name,
            perfil?.country_code,
          ])}
          idiomaInicial={idiomaFormulario}
          nombreInicial={perfil?.display_name ?? ""}
          paisInicial={perfil?.country_code ?? ""}
          editando={Boolean(perfil)}
          salaId={salaId}
          error={query.error}
          guardado={query.guardado === "1"}
          guardar={guardarPerfil}
        />
      </div>
    </main>
  );
}
