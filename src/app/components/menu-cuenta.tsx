import Link from "next/link";
import { Suspense } from "react";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import type { Idioma } from "@/lib/i18n/config";
import { obtenerIdioma } from "@/lib/i18n/server";
import { obtenerTextos } from "@/lib/i18n/textos";
import MenuDesplegable from "./menu-desplegable";
import { regresarASeleccion } from "../salas/actions";

const iconos = {
  menu: "M4 6h16M4 12h16M4 18h16",
  perfil:
    "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2",
  salas: "M4 5h16v14H4zM4 9h16M8 5v4M16 5v4",
  favoritos:
    "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
  plataformas: "M4 5h16v12H4zM8 21h8M12 17v4",
  salir: "M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7",
};

function Icono({ nombre }: { nombre: keyof typeof iconos }) {
  return (
    <svg
      aria-hidden="true"
      className="size-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={iconos[nombre]} />
    </svg>
  );
}

async function cerrarSesion() {
  "use server";
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("Error al cerrar sesión:", error.message);
  revalidatePath("/", "layout");
  redirect("/login");
}

const claseOpcion =
  "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#ff6474] active:bg-white/10";

function ContenidoMenu({
  salaId,
  idioma,
}: {
  salaId?: string;
  idioma: Idioma;
}) {
  const t = obtenerTextos(idioma).cuenta;

  return (
    <MenuDesplegable>
      <summary
        lang={idioma}
        className="flex size-12 cursor-pointer list-none items-center justify-center rounded-xl border border-zinc-700 bg-black/80 text-white hover:border-[#ff4354] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6474] [&::-webkit-details-marker]:hidden"
      >
        <Icono nombre="menu" />
        <span className="sr-only">{t.menu}</span>
      </summary>
      <nav
        lang={idioma}
        aria-label={t.etiqueta}
        className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-zinc-800 bg-black p-2 shadow-[0_16px_42px_#0009]"
      >
        <Link
          href={salaId ? `/perfil?editar=1&sala=${salaId}` : "/perfil?editar=1"}
          className={claseOpcion}
        >
          <Icono nombre="perfil" />
          {t.perfil}
        </Link>
        <Link href="/salas" className={claseOpcion}>
          <Icono nombre="salas" />
          {t.salas}
        </Link>
        <Link
          href={salaId ? `/salas/${salaId}/favoritos` : "/favoritos"}
          className={claseOpcion}
        >
          <Icono nombre="favoritos" />
          {t.favoritos}
        </Link>
        {salaId && (
          <form action={regresarASeleccion}>
            <input type="hidden" name="sala" value={salaId} />
            <button type="submit" className={claseOpcion}>
              <Icono nombre="plataformas" />
              {t.plataformas}
            </button>
          </form>
        )}
        <form action={cerrarSesion} className="mt-1 border-t border-zinc-800 pt-1">
          <button type="submit" className={claseOpcion}>
            <Icono nombre="salir" />
            {t.salir}
          </button>
        </form>
      </nav>
    </MenuDesplegable>
  );
}

async function MenuConIdioma({ salaId }: { salaId?: string }) {
  const idioma = await obtenerIdioma();
  return <ContenidoMenu salaId={salaId} idioma={idioma} />;
}

export default function MenuCuenta({
  salaId,
  idioma,
}: {
  salaId?: string;
  idioma?: Idioma;
}) {
  if (idioma) return <ContenidoMenu salaId={salaId} idioma={idioma} />;

  return (
    <Suspense
      fallback={
        <div
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-xl border border-zinc-700 bg-black/80 text-zinc-500"
        >
          <Icono nombre="menu" />
        </div>
      }
    >
      <MenuConIdioma salaId={salaId} />
    </Suspense>
  );
}
