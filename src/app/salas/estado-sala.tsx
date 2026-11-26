"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

type Props = {
  salaId: string;
  usuarioId: string;
};

type Seleccion = {
  user_id: string;
};

export default function EstadoSala({ salaId, usuarioId }: Props) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );

    let activo = true;
    let canal: ReturnType<typeof supabase.channel> | undefined;

    async function conectar() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!activo || !session) return;

      const filtro = {
        schema: "public",
        table: "room_preferences",
        filter: `room_id=eq.${salaId}`,
      };

      function alGuardar({ new: fila }: { new: Seleccion }) {
        if (activo && fila.user_id !== usuarioId) {
          router.refresh();
        }
      }

      canal = supabase
        .channel(`selecciones-sala:${salaId}`)
        .on<Seleccion>(
          "postgres_changes",
          { ...filtro, event: "INSERT" },
          alGuardar,
        )
        .on<Seleccion>(
          "postgres_changes",
          { ...filtro, event: "UPDATE" },
          alGuardar,
        )
        .subscribe((estado) => {
          if (activo && estado === "SUBSCRIBED") {
            router.refresh();
          }
        });
    }

    void conectar();

    return () => {
      activo = false;
      if (canal) void supabase.removeChannel(canal);
    };
  }, [router, salaId, usuarioId]);

  return null;
}
