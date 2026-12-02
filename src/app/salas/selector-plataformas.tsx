"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import type { Idioma } from "@/lib/i18n/config";

type Plataforma = {
  id: number;
  nombre: string;
  logo: string | null;
};

const TEXTOS = {
  es: {
    buscar: "Buscar plataformas",
    placeholder: "Busca Netflix, Disney+, Prime Video…",
    limpiar: "Limpiar búsqueda",
    sinResultados: "No encontramos plataformas con ese nombre.",
    resultados: "{cantidad} de {total} plataformas",
  },
  en: {
    buscar: "Search streaming services",
    placeholder: "Search Netflix, Disney+, Prime Video…",
    limpiar: "Clear search",
    sinResultados: "No streaming services found with that name.",
    resultados: "{cantidad} of {total} streaming services",
  },
};

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export default function SelectorPlataformas({
  plataformas,
  seleccionInicial,
  idioma,
}: {
  plataformas: Plataforma[];
  seleccionInicial: number[];
  idioma: Idioma;
}) {
  const t = TEXTOS[idioma];
  const [consulta, setConsulta] = useState("");
  const entrada = useRef<HTMLInputElement>(null);
  const id = useId();
  const busqueda = normalizar(consulta);
  const palabras = busqueda.split(/\s+/).filter(Boolean);
  const opciones = plataformas.map((plataforma) => ({
    plataforma,
    visible: palabras.every((palabra) =>
      normalizar(plataforma.nombre).includes(palabra),
    ),
  }));
  const cantidad = opciones.filter((opcion) => opcion.visible).length;

  return (
    <div lang={idioma} className="mt-6">
      <label htmlFor={id} className="sr-only">
        {t.buscar}
      </label>
      <div className="relative">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-zinc-400"
        >
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 4 4" strokeLinecap="round" />
        </svg>
        <input
          ref={entrada}
          id={id}
          type="search"
          value={consulta}
          onChange={(evento) => setConsulta(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key === "Enter") evento.preventDefault();
          }}
          aria-controls={`${id}-opciones`}
          placeholder={t.placeholder}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 py-3 pl-11 pr-12 text-base text-white placeholder:text-zinc-500 focus:border-[#ff4354] focus:outline-none focus:ring-1 focus:ring-[#ff4354] [&::-webkit-search-cancel-button]:appearance-none"
        />
        {consulta && (
          <button
            type="button"
            aria-label={t.limpiar}
            onClick={() => {
              setConsulta("");
              entrada.current?.focus();
            }}
            className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-2xl text-zinc-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#ff4354]"
          >
            <span aria-hidden="true">×</span>
          </button>
        )}
      </div>

      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={busqueda ? "mt-3 text-sm text-zinc-400" : "sr-only"}
      >
        {busqueda
          ? cantidad === 0
            ? t.sinResultados
            : t.resultados
                .replace("{cantidad}", String(cantidad))
                .replace("{total}", String(plataformas.length))
          : ""}
      </p>

      <div
        id={`${id}-opciones`}
        className="mt-4 grid grid-cols-2 gap-3 min-[360px]:grid-cols-3"
      >
        {opciones.map(({ plataforma, visible }) => (
          <label
            key={plataforma.id}
            hidden={!visible}
            className={`relative ${visible ? "flex" : "hidden"} min-h-28 min-w-0 cursor-pointer flex-col items-center
                       justify-center gap-2 rounded-2xl border border-zinc-800
                       bg-zinc-950 px-2 pb-3 pt-6 text-center
                       has-checked:border-[#ff4354] has-checked:bg-[#24090e]
                       has-focus-visible:outline-2 has-focus-visible:outline-offset-2
                       has-focus-visible:outline-[#ff6474] motion-safe:transition-colors`}
          >
            {/* Las casillas permanecen montadas: buscar no pierde selecciones. */}
            <input
              type="checkbox"
              name="plataformas"
              value={plataforma.id}
              defaultChecked={seleccionInicial.includes(plataforma.id)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="absolute right-2 top-2 grid size-5 place-items-center
                         rounded-full border border-zinc-600 text-xs font-bold
                         text-transparent peer-checked:border-[#ff4354]
                         peer-checked:bg-[#ff4354] peer-checked:text-black"
            >
              ✓
            </span>
            {plataforma.logo && (
              <Image
                src={`https://image.tmdb.org/t/p/w92${plataforma.logo}`}
                alt=""
                width={44}
                height={44}
                unoptimized
                className="rounded-xl"
              />
            )}
            <span className="w-full break-words text-xs font-semibold leading-snug text-zinc-100">
              {plataforma.nombre}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
