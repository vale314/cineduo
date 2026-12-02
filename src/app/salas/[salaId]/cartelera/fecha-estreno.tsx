import { IDIOMA_TMDB, type Idioma } from "@/lib/i18n/config";

export default function FechaEstreno({
  fecha,
  idioma,
  className = "mt-1 text-xs text-zinc-400",
}: {
  fecha: string | null | undefined;
  idioma: Idioma;
  className?: string;
}) {
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;

  const estreno = new Date(`${fecha}T00:00:00Z`);
  if (!Number.isFinite(estreno.getTime()) || estreno.toISOString().slice(0, 10) !== fecha) {
    return null;
  }

  const texto = new Intl.DateTimeFormat(IDIOMA_TMDB[idioma], {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(estreno);

  return (
    <p className={className}>
      <time dateTime={fecha}>{texto}</time>
    </p>
  );
}
