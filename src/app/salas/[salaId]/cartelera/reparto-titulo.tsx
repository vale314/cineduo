import Image from "next/image";
import type { Idioma } from "@/lib/i18n/config";
import { obtenerTextosCartelera } from "@/lib/i18n/cartelera";
import { obtenerCreditosTitulo, type TipoCatalogo } from "@/lib/tmdb/cartelera";

type Props = {
  tipo: TipoCatalogo;
  tituloId: number;
  idioma: Idioma;
  creadores: { id: number; nombre: string }[];
};

export default async function RepartoTitulo({
  tipo,
  tituloId,
  idioma,
  creadores,
}: Props) {
  const t = obtenerTextosCartelera(idioma).reparto;
  const creditos = await obtenerCreditosTitulo(tipo, tituloId, idioma)
    .catch((error: unknown) => {
      console.error("No se pudieron cargar los créditos:", tituloId, error);
      return null;
    });
  const responsables = tipo === "movie" ? creditos?.directores ?? [] : creadores;
  const etiqueta = tipo === "movie"
    ? responsables.length === 1 ? t.director : t.directores
    : responsables.length === 1 ? t.creador : t.creadores;

  return (
    <section
      lang={idioma}
      aria-labelledby="ficha-reparto"
      className="mt-8 min-w-0 border-t border-zinc-900 pt-6"
    >
      {responsables.length > 0 && (
        <dl className="mb-6 text-sm leading-relaxed">
          <dt className="font-semibold text-zinc-400">{etiqueta}</dt>
          <dd className="mt-1 break-words font-semibold text-white">
            {responsables.map((persona) => persona.nombre).join(", ")}
          </dd>
        </dl>
      )}

      <h2 id="ficha-reparto" className="text-lg font-bold">{t.titulo}</h2>
      {!creditos ? (
        <p role="status" className="mt-3 text-sm text-zinc-400">
          {t.errorCargar}
        </p>
      ) : creditos.reparto.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-400">{t.sinReparto}</p>
      ) : (
        <ul
          tabIndex={0}
          aria-label={t.titulo}
          className="mt-4 flex snap-x snap-proximity gap-3 overflow-x-auto rounded-xl p-0.5 pb-3 focus-visible:outline-2 focus-visible:outline-[#ff6474] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-4"
        >
          {creditos.reparto.map((persona) => (
            <li key={persona.id} className="w-28 shrink-0 snap-start sm:w-32">
              <div className="aspect-[2/3] overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                {persona.foto ? (
                  <Image
                    src={`https://image.tmdb.org/t/p/w185${persona.foto}`}
                    alt=""
                    width={185}
                    height={278}
                    loading="lazy"
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div aria-hidden="true" className="grid h-full place-items-center bg-linear-to-b from-zinc-900 to-zinc-950 text-zinc-600">
                    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" className="size-16">
                      <circle cx="32" cy="23" r="10" />
                      <path d="M13 55v-5a19 19 0 0 1 38 0v5" strokeLinecap="round" />
                    </svg>
                  </div>
                )}
              </div>
              <p className="mt-2 break-words text-sm font-semibold leading-snug text-white">
                {persona.nombre}
              </p>
              {persona.personaje && (
                <p className="mt-1 break-words text-xs leading-relaxed text-zinc-400">
                  {persona.personaje}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CargandoReparto({ idioma }: { idioma: Idioma }) {
  const t = obtenerTextosCartelera(idioma).reparto;
  return (
    <section lang={idioma} aria-busy="true" className="mt-8 min-w-0 border-t border-zinc-900 pt-6">
      <h2 className="text-lg font-bold">{t.titulo}</h2>
      <p role="status" className="sr-only">{t.cargando}</p>
      <div aria-hidden="true" className="mt-4 flex gap-3 overflow-hidden sm:gap-4">
        {[0, 1, 2, 3, 4, 5].map((indice) => (
          <div key={indice} className="w-28 shrink-0 sm:w-32">
            <div className="aspect-[2/3] rounded-xl bg-zinc-900 motion-safe:animate-pulse" />
            <div className="mt-2 h-4 w-4/5 rounded bg-zinc-900" />
          </div>
        ))}
      </div>
    </section>
  );
}
