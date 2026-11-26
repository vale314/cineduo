"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useEffect, useState } from "react";

export default function LoginPage() {
  const [supabase] = useState(() =>
    createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    ),
  );

  const [email, setEmail] = useState("");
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
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
    } catch {
      setError("No pudimos abrir Google. Inténtalo otra vez.");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#151319] px-6 text-white">
      <section className="w-full max-w-sm">
        <h1 className="text-5xl font-bold tracking-tight">CineDuo</h1>
        <p className="mt-3 text-lg text-zinc-300">¿Qué vemos juntos hoy?</p>

        {email ? (
          <p className="mt-8">
            Sesión iniciada con <strong>{email}</strong>
          </p>
        ) : (
          <button
            onClick={entrarConGoogle}
            disabled={loading}
            className="mt-8 w-full rounded-xl bg-[#ff907e] py-4 font-semibold text-zinc-950 disabled:opacity-60"
          >
            {loading ? "Conectando…" : "Continuar con Google"}
          </button>
        )}

        {error && (
          <p role="alert" className="mt-4 text-red-300">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
