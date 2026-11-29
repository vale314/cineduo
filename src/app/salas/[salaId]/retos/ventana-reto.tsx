"use client";

import { createBrowserClient } from "@supabase/ssr";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  avisarCambioReto,
  JUEGOS_RETO,
  type JuegoId,
  type RetoSala,
} from "@/lib/retos";
import { elegirJuegoReto, responderReto } from "./actions";
import DialogoReto, { EsperaReto } from "./dialogo-reto";
import ControladorPartida from "../partidas/controlador-partida";
import { MODULOS_JUEGO } from "../partidas/registro";
import RuletaReto from "./ruleta-reto";

export default function VentanaReto({
  reto,
  usuarioId,
  vigente,
  desfaseServidor,
  onCerrar,
}: {
  reto: RetoSala;
  usuarioId: string;
  vigente: boolean;
  desfaseServidor: number;
  onCerrar: () => void;
}) {
  const router = useRouter();
  const [destinoFinal, setDestinoFinal] = useState<string | null>(null);
  const [ahora, setAhora] = useState(0);
  const guardando = useRef(false);
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState("");
  const [aceptadoLocal, setAceptadoLocal] = useState(false);
  const [cerrarTrasCancelar, setCerrarTrasCancelar] = useState(false);
  const [juego, setJuego] = useState<JuegoId | null>(null);
  const [confirmado, setConfirmado] = useState<JuegoId | null>(null);
  const soyReceptor = reto.recipient_id === usuarioId;
  const aceptado = reto.status === "accepted" || aceptadoLocal;
  const elegido = JUEGOS_RETO.find(
    (opcion) => opcion.id === (reto.selected_game ?? confirmado),
  );

  useEffect(() => {
    if (
      !vigente ||
      reto.status !== "accepted" ||
      reto.selected_game ||
      confirmado
    )
      return;
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );
    let activo = true;
    let cola = Promise.resolve();
    function publicar(listo: boolean) {
      cola = cola
        .then(async () => {
          if (listo && !activo) return;
          const { error } = await supabase.rpc("cineduo_seleccion_reto", {
            p_reto_id: reto.id,
            p_accion: listo ? "ready" : "away",
          });
          if (error && activo)
            console.error(
              "No se pudo actualizar la espera del reto:",
              error.code,
              error.message,
            );
        })
        .catch((error) => {
          if (activo) console.error("No se pudo conectar la espera:", error);
        });
    }
    function actualizar() {
      publicar(!document.hidden);
    }
    actualizar();
    const intervalo = window.setInterval(actualizar, 5000);
    document.addEventListener("visibilitychange", actualizar);
    window.addEventListener("pageshow", actualizar);
    return () => {
      activo = false;
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", actualizar);
      window.removeEventListener("pageshow", actualizar);
      publicar(false);
    };
  }, [reto.id, reto.status, reto.selected_game, confirmado, vigente]);

  async function actuar(form: FormData) {
    if (guardando.current || !vigente) return;
    const accion = form.get("accion");
    guardando.current = true;
    setPendiente(true);
    setError("");
    try {
      const resultado =
        accion === "choose"
          ? await elegirJuegoReto(form)
          : await responderReto(form);
      if (resultado.error) {
        setError(resultado.error);
        return;
      }
      if (accion === "accept") setAceptadoLocal(true);
      else if (accion === "choose") setConfirmado(juego);
      else setCerrarTrasCancelar(true);
    } catch {
      setError("No pudimos confirmar el cambio. Inténtalo otra vez.");
    } finally {
      guardando.current = false;
      setPendiente(false);
      avisarCambioReto(reto.room_id);
    }
  }

  const finRuleta = reto.roulette_ends_at
    ? Date.parse(reto.roulette_ends_at)
    : 0;
  useEffect(() => {
    if (!finRuleta) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    function actualizar() {
      const hora = Date.now() + desfaseServidor;
      setAhora(hora);
      if (hora >= finRuleta && timer) clearInterval(timer);
    }
    actualizar();
    if (Date.now() + desfaseServidor < finRuleta)
      timer = setInterval(actualizar, 150);
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [finRuleta, desfaseServidor]);
  const jugar = Boolean(
    reto.selected_game &&
    MODULOS_JUEGO[reto.selected_game] &&
    (!finRuleta || ahora >= finRuleta),
  );

  let titulo = "Esperando oponente";
  if (!vigente) titulo = "Reto finalizado";
  else if (!aceptado && soyReceptor)
    titulo = `${reto.sender_name} te ha retado`;
  else if (aceptado && reto.selection_mode === "roulette")
    titulo = "Ruleta compartida";
  else if (aceptado && elegido) titulo = "Juego elegido";
  else if (aceptado && soyReceptor) titulo = "Elige el juego";

  if (jugar)
    return (
      <DialogoReto
        titulo={elegido?.nombre ?? "Partida"}
        bloquearCierre={true}
        solicitarCierre={Boolean(destinoFinal)}
        onCerrar={() => {
          onCerrar();
          if (destinoFinal) router.push(destinoFinal);
        }}
      >
        <ControladorPartida
          reto={reto}
          usuarioId={usuarioId}
          desfaseServidor={desfaseServidor}
          onFinalizar={setDestinoFinal}
        />
      </DialogoReto>
    );

  return (
    <DialogoReto
      titulo={titulo}
      bloquearCierre={pendiente || (vigente && (aceptado || !soyReceptor))}
      solicitarCierre={!vigente || cerrarTrasCancelar}
      onCerrar={onCerrar}
    >
      <div className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-white/5 p-3 text-left">
        {reto.poster_path && (
          <Image
            src={`https://image.tmdb.org/t/p/w185${reto.poster_path}`}
            alt={`Póster de ${reto.title}`}
            width={185}
            height={278}
            unoptimized
            className="aspect-[2/3] w-14 shrink-0 rounded-lg object-cover"
          />
        )}
        <div className="min-w-0">
          <p className="break-words text-sm font-bold text-white">
            {reto.title}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            {reto.selection_mode === "roulette"
              ? "Elegimos con ruleta"
              : "Elige quien recibe el reto"}
          </p>
        </div>
      </div>

      {!aceptado && !soyReceptor && (
        <EsperaReto
          texto={`Esperando a que ${reto.recipient_name} acepte el reto…`}
        />
      )}
      {!aceptado && soyReceptor && (
        <p className="mt-5 text-sm text-zinc-200">¿Aceptas el reto?</p>
      )}
      {aceptado && reto.selection_mode === "roulette" && (
        <RuletaReto reto={reto} desfaseServidor={desfaseServidor} />
      )}
      {aceptado &&
        reto.selection_mode === "partner" &&
        (elegido ? (
          <div
            role="status"
            className="mt-6 rounded-2xl border border-[#ff4354] bg-[#360b13] p-5"
          >
            <span aria-hidden="true" className="text-4xl">
              {elegido.icono}
            </span>
            <p className="mt-3 text-lg font-bold text-white">
              {elegido.nombre}
            </p>
          </div>
        ) : soyReceptor ? (
          <form action={actuar} className="mt-5" aria-busy={pendiente}>
            <input type="hidden" name="reto" value={reto.id} />
            <input type="hidden" name="accion" value="choose" />
            <input type="hidden" name="juego" value={juego ?? ""} />
            <fieldset disabled={pendiente} className="border-0 p-0">
              <div className="grid grid-cols-2 gap-3">
                {JUEGOS_RETO.map((opcion) => (
                  <button
                    key={opcion.id}
                    type="button"
                    aria-pressed={juego === opcion.id}
                    onClick={() => setJuego(opcion.id)}
                    disabled={!opcion.disponible}
                    className={`flex min-h-32 min-w-0 flex-col items-center justify-center gap-3 rounded-2xl border px-3 py-5 text-white disabled:cursor-default disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-white ${juego === opcion.id ? "border-[#ff4354] bg-[#360b13]" : "border-zinc-700 bg-zinc-950"}`}
                  >
                    <span aria-hidden="true" className="text-4xl">
                      {opcion.icono}
                    </span>
                    <span className="text-sm font-semibold">
                      {opcion.nombre}
                      {!opcion.disponible && (
                        <span className="mt-1 block text-xs font-normal text-zinc-400">
                          Próximamente
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={!juego || pendiente}
                className="mt-4 min-h-12 w-full rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-4 font-bold text-white disabled:opacity-40"
              >
                {pendiente ? "Guardando…" : "Confirmar juego"}
              </button>
            </fieldset>
          </form>
        ) : (
          <EsperaReto
            texto={`${reto.recipient_name} está eligiendo el juego…`}
          />
        ))}

      <form action={actuar} className="mt-5" aria-busy={pendiente}>
        <input type="hidden" name="reto" value={reto.id} />
        <fieldset
          disabled={pendiente || !vigente}
          className="space-y-2 border-0 p-0"
        >
          {!aceptado && soyReceptor && (
            <button
              type="submit"
              name="accion"
              value="accept"
              className="min-h-12 w-full rounded-xl border border-[#ef3448] bg-linear-to-b from-[#d5152b] to-[#ab0c20] px-4 font-bold text-white disabled:opacity-50"
            >
              {pendiente ? "Guardando…" : "Aceptar reto"}
            </button>
          )}
          <button
            type="submit"
            name="accion"
            value={!aceptado && soyReceptor ? "reject" : "cancel"}
            className="min-h-11 w-full rounded-xl border border-zinc-700 px-4 text-sm font-semibold text-zinc-300 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50"
          >
            {pendiente ? "Guardando…" : "Cancelar reto"}
          </button>
        </fieldset>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-200">
          {error}
        </p>
      )}
    </DialogoReto>
  );
}
