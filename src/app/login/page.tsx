"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useEffect, useState, type PointerEvent } from "react";

const ESTRELLAS = [
  [9, 14],
  [22, 24],
  [34, 11],
  [51, 19],
  [67, 13],
  [79, 26],
  [92, 17],
  [13, 43],
  [26, 36],
  [37, 29],
  [62, 32],
  [87, 43],
  [8, 59],
  [24, 67],
  [77, 60],
  [92, 68],
] as const;

function moverFondo(evento: PointerEvent<HTMLElement>) {
  const pantalla = evento.currentTarget;
  const area = pantalla.getBoundingClientRect();
  const x = (evento.clientX - area.left) / area.width - 0.5;
  const y = (evento.clientY - area.top) / area.height - 0.5;

  pantalla.style.setProperty("--fondo-x", `${x * 28}px`);
  pantalla.style.setProperty("--fondo-y", `${y * 22}px`);
}

export default function LoginPage() {
  const [supabase] = useState(() =>
    createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    ),
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("error")) {
      setError(
        "No se completó el acceso con Google. Puedes intentarlo otra vez.",
      );
    }

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (data.user) window.location.replace("/perfil");
      })
      .catch(() => setError("No pudimos comprobar tu sesión."))
      .finally(() => setLoading(false));
  }, [supabase]);

  async function entrarConGoogle() {
    setError("");
    setLoading(true);

    try {
      const regreso =
        process.env.NEXT_PUBLIC_AUTH_REDIRECT_URL?.trim() ||
        `${window.location.origin}/auth/callback`;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: regreso,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;
      if (!data.url)
        throw new Error("Supabase no devolvió la dirección de Google.");

      const direccion = new URL(data.url);

      window.alert(
        `Proyecto: ${direccion.hostname}\n\n` +
          `Regreso enviado: ${direccion.searchParams.get("redirect_to")}`,
      );

      window.location.assign(data.url);
    } catch (error) {
      console.error("Error al iniciar sesión:", error);
      setError("No pudimos abrir Google. Inténtalo otra vez.");
      setLoading(false);
    }
  }

  return (
    <main
      className="relative isolate grid min-h-dvh w-full place-items-center overflow-hidden bg-black px-6 py-10 text-white"
      onPointerMove={(evento) => {
        if (evento.pointerType !== "touch") moverFondo(evento);
      }}
      onPointerDown={moverFondo}
      onPointerLeave={(evento) => {
        evento.currentTarget.style.removeProperty("--fondo-x");
        evento.currentTarget.style.removeProperty("--fondo-y");
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 motion-safe:translate-x-[var(--fondo-x,0px)] motion-safe:translate-y-[var(--fondo-y,0px)] motion-safe:transition-transform motion-safe:duration-300"
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at 50% 38%, #620915 0%, #260308 25%, transparent 63%)",
          }}
        />

        {ESTRELLAS.map(([x, y], indice) => (
          <span
            key={`${x}-${y}`}
            className={`absolute rounded-full motion-safe:animate-pulse ${
              indice % 4 === 0
                ? "size-[3px] bg-[#ff7b8c] shadow-[0_0_10px_#ff4354]"
                : "size-[2px] bg-white/50"
            }`}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              animationDelay: `${indice * 190}ms`,
              animationDuration: `${3 + (indice % 4)}s`,
            }}
          />
        ))}
      </div>

      <section className="relative z-10 w-full max-w-sm text-center">
        <div aria-hidden="true" className="relative mx-auto mb-7 h-14 w-24">
          <span className="absolute left-1 top-0 size-14 rounded-full border border-[#ff495a] bg-[#a00920]/20 shadow-[0_0_26px_#ff12252e]" />
          <span className="absolute right-1 top-0 size-14 rounded-full border border-[#ff495a] bg-[#a00920]/20 shadow-[0_0_26px_#ff12252e]" />
        </div>

        <h1 className="text-[clamp(3rem,13vw,5rem)] font-extrabold leading-none tracking-[-0.07em]">
          Cine<span className="text-[#ff4354]">Duo</span>
        </h1>

        <p className="mt-4 text-lg text-zinc-300">¿Qué vemos juntos hoy?</p>

        <button
          type="button"
          onClick={entrarConGoogle}
          disabled={loading}
          className="mt-8 min-h-14 w-full rounded-[14px] border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-5 py-3.5 font-bold text-white shadow-[0_10px_28px_#e11d3538] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-wait disabled:opacity-65 motion-safe:transition-transform motion-safe:active:scale-[0.98]"
        >
          {loading ? "Conectando…" : "Continuar con Google"}
        </button>

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-200">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
