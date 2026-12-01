import type { Idioma } from "@/lib/i18n/config";
import { obtenerTextos } from "@/lib/i18n/textos";

export default function PiePagina({ idioma }: { idioma: Idioma }) {
  const t = obtenerTextos(idioma).comun;

  return (
    <footer
      lang={idioma}
      className="mt-auto shrink-0 bg-black px-6 pb-6 pt-5 text-center font-sans"
    >
      <p className="flex flex-col items-center justify-center gap-1 text-xs leading-relaxed text-zinc-500 sm:flex-row sm:gap-1.5">
        <span>{t.creadoPor}</span>
        <a
          href="https://www.valentinruiz.com/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t.sitioCreador}
          className="group rounded-sm text-[13px] font-semibold tracking-[-0.025em] text-zinc-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff6474] motion-safe:transition-colors"
        >
          Valentin{" "}
          <span className="font-normal text-zinc-400 group-hover:text-zinc-200">
            Codeworks
          </span>
        </a>
      </p>
    </footer>
  );
}
