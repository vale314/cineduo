import type { ComponentType } from "react";
import type { PropsJuego } from "@/lib/partidas/tipos";
import TableroMemorama from "./juegos/memorama/tablero";
import { esEstadoMemorama } from "./juegos/memorama/tipos";

// La ventana conoce este contrato, no las cartas ni las reglas de cada juego.
type ModuloJuego = {
  nombre: string;
  instrucciones: string;
  Pantalla: ComponentType<PropsJuego<unknown>>;
  validar: (dato: unknown) => boolean;
  puntuaciones?: (dato: unknown) => Record<string, number>;
  ronda?: (dato: unknown) => number;
};

function PantallaMemorama(props: PropsJuego<unknown>) {
  return esEstadoMemorama(props.estado) ? (
    <TableroMemorama {...props} estado={props.estado} />
  ) : null;
}

export const MODULOS_JUEGO: Record<string, ModuloJuego> = {
  memorama: {
    nombre: "Memorama",
    instrucciones:
      "Encuentra más parejas que tu pareja. Si aciertas, conservas el turno. Si empatan, jugamos un desempate corto.",
    Pantalla: PantallaMemorama,
    validar: esEstadoMemorama,
    puntuaciones: (dato) => (esEstadoMemorama(dato) ? dato.scores : {}),
    ronda: (dato) => (esEstadoMemorama(dato) ? dato.round : 1),
  },
};
