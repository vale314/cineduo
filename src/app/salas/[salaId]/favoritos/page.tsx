import Link from "next/link";
import { obtenerIdioma } from "@/lib/i18n/server";
import {
  obtenerTextosFavoritos,
  formatearTextoFavoritos,
  type TextosFavoritos,
} from "@/lib/i18n/favoritos";
import { Suspense } from "react";
import {
  COLUMNAS_FAVORITOS,
  contextoFavoritos,
  nombresFavoritos,
  type Favorito,
  type TipoFavorito,
} from "@/lib/favoritos";
import Loading from "../../../loading";
import MenuCuenta from "../../../components/menu-cuenta";
import EncabezadoCartelera from "../cartelera/encabezado-cartelera";
import VentanaLista from "./ventana-lista";
import TarjetaFavorito from "./tarjeta-favorito";
import SincronizarListas from "./sincronizar-listas";
import EstadoSala from "../../estado-sala";

type Props = {
  params: Promise<{ salaId: string }>;
  searchParams: Promise<{ lista?: string; pagina?: string }>;
};

const LISTAS: {
  id: string;
  titulo: keyof TextosFavoritos["listas"];
  tipo: TipoFavorito;
  vistas: boolean;
}[] = [
  {
    id: "peliculas",
    titulo: "peliculas",
    tipo: "movie",
    vistas: false,
  },
  { id: "series", titulo: "series", tipo: "tv", vistas: false },
  {
    id: "peliculas-vistas",
    titulo: "peliculas-vistas",
    tipo: "movie",
    vistas: true,
  },
  { id: "series-vistas", titulo: "series-vistas", tipo: "tv", vistas: true },
];

export default function FavoritosPage(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <ContenidoFavoritos {...props} />
    </Suspense>
  );
}

async function ContenidoFavoritos({ params, searchParams }: Props) {
  const { salaId } = await params;
  const query = await searchParams;
  const { supabase, user, sala } = await contextoFavoritos(salaId);
  const idioma = await obtenerIdioma();
  const t = obtenerTextosFavoritos(idioma);
  const ruta = `/salas/${salaId}/favoritos`;
  const activa = LISTAS.find((lista) => lista.id === query.lista);
  const solicitada = Number(query.pagina ?? 1);
  const pagina =
    Number.isSafeInteger(solicitada) && solicitada > 0 && solicitada <= 100000
      ? solicitada
      : 1;

  async function cargarLista(
    tipo: TipoFavorito,
    vistas: boolean,
    desde: number,
    cantidad: number,
  ) {
    let consulta = supabase
      .from("room_titles")
      .select(COLUMNAS_FAVORITOS, { count: "exact" })
      .eq("room_id", salaId)
      .eq("media_type", tipo);
    consulta = vistas
      ? consulta.not("watched_at", "is", null)
      : consulta.is("watched_at", null);
    const { data, error, count } = await consulta
      .order(vistas ? "watched_at" : "created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(desde, desde + cantidad - 1);
    if (error)
      throw new Error(t.errorCargarFavoritos);
    return { titulos: (data ?? []) as Favorito[], total: count ?? 0 };
  }

  const [nombres, resumen, ampliada] = await Promise.all([
    nombresFavoritos(salaId, supabase),
    Promise.all(
      LISTAS.map(async (lista) => ({
        ...lista,
        ...(await cargarLista(lista.tipo, lista.vistas, 0, 8)),
      })),
    ),
    activa
      ? cargarLista(activa.tipo, activa.vistas, (pagina - 1) * 24, 24)
      : null,
  ]);
  const participantes = [sala.owner_id, sala.guest_id as string];
  const pareja =
    nombres.find((persona) => persona.user_id !== user.id)?.display_name ??
    t.pareja;

  function tarjeta(item: Favorito) {
    return (
      <TarjetaFavorito
        item={item}
        nombres={nombres}
        usuarioId={user.id}
        idioma={idioma}
        participantes={participantes}
      />
    );
  }

  return (
    <main lang={idioma} className="relative isolate min-h-dvh overflow-x-clip bg-black px-5 pb-12 pt-6 text-white sm:px-8 sm:pt-10">
      <EstadoSala
        salaId={salaId}
        usuarioId={user.id}
        sincronizarSelecciones={false}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96"
        style={{
          backgroundImage:
            "radial-gradient(ellipse at 45% 0%, #580b17 0%, #280408 34%, transparent 75%), radial-gradient(circle at 15% 12%, #ff8995 1px, transparent 3px), radial-gradient(circle at 83% 21%, #fff9 1px, transparent 2px)",
        }}
      />
      <div className="mx-auto w-full max-w-5xl">
        <EncabezadoCartelera>
          <Link
            href={`/salas/${salaId}/cartelera#inicio-cartelera`}
            aria-label={t.inicioCartelera}
            className="rounded-md text-2xl font-extrabold tracking-[-0.07em] focus-visible:outline-2 focus-visible:outline-[#ff6474]"
          >
            Cine<span className="text-[#ff4354]">Duo</span>
          </Link>
          <MenuCuenta salaId={salaId} idioma={idioma} />
        </EncabezadoCartelera>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight sm:text-5xl">
          {t.titulo}
        </h1>
        <p className="mt-2 text-sm text-zinc-300">{formatearTextoFavoritos(t.coleccion, { nombre: pareja })}</p>
        <div className="mt-8 space-y-9">
          {resumen.map((lista) => (
            <section key={lista.id} aria-labelledby={`lista-${lista.id}`}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id={`lista-${lista.id}`} className="text-lg font-bold">
                  {t.listas[lista.titulo]}{" "}
                  <span className="text-sm font-normal text-zinc-400">
                    ({lista.total})
                  </span>
                </h2>
                {lista.total > 0 && (
                  <Link
                    href={`${ruta}?lista=${lista.id}`}
                    scroll={false}
                    prefetch={false}
                    className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-[#ff6474]"
                  >
                    {t.verTodas}
                  </Link>
                )}
              </div>
              {lista.titulos.length === 0 ? (
                <p className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-sm text-zinc-400">
                  {lista.vistas
                    ? t.vaciaVistas
                    : t.vaciaPendientes}
                </p>
              ) : (
                <ul className="flex snap-x snap-proximity gap-4 overflow-x-auto p-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {lista.titulos.map((item) => (
                    <li
                      key={item.id}
                      className="w-40 shrink-0 snap-start sm:w-44"
                    >
                      {tarjeta(item)}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
      {activa && ampliada && (
        <VentanaLista
          key={activa.id}
          idioma={idioma}
          titulo={t.listas[activa.titulo]}
          regreso={ruta}
          pagina={pagina}
        >
          {ampliada.titulos.length ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4">
              {ampliada.titulos.map((item) => (
                <div key={item.id}>{tarjeta(item)}</div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-400">{t.paginaVacia}</p>
          )}
          {(pagina > 1 || pagina * 24 < ampliada.total) && (
            <nav
              aria-label={t.paginasLista}
              className="mt-6 flex items-center gap-3 text-sm"
            >
              {pagina > 1 && (
                <Link
                  href={`${ruta}?lista=${activa.id}&pagina=${pagina - 1}`}
                  replace
                  scroll={false}
                  className="min-h-11 rounded-xl border border-zinc-700 px-3 py-3 text-[#ff6474]"
                >
                  {t.anterior}
                </Link>
              )}
              <span className="text-zinc-400">{formatearTextoFavoritos(t.pagina, { numero: pagina })}</span>
              {pagina * 24 < ampliada.total && (
                <Link
                  href={`${ruta}?lista=${activa.id}&pagina=${pagina + 1}`}
                  replace
                  scroll={false}
                  className="ml-auto min-h-11 rounded-xl border border-zinc-700 px-3 py-3 text-[#ff6474]"
                >
                  {t.siguiente}
                </Link>
              )}
            </nav>
          )}
        </VentanaLista>
      )}
    </main>
  );
}
