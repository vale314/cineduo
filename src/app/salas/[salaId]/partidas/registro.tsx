import type { ComponentType } from "react";
import type { PropsJuego } from "@/lib/partidas/tipos";
import TableroAsientos from "./juegos/asientos/tablero";
import { esEstadoAsientos } from "./juegos/asientos/tipos";
import TableroMemorama from "./juegos/memorama/tablero";
import TableroPalabra from "./juegos/palabra/tablero";
import { esEstadoPalabra } from "./juegos/palabra/tipos";
import { esEstadoMemorama } from "./juegos/memorama/tipos";

// La ventana conoce este contrato, no las cartas ni las reglas de cada juego.
type ModuloJuego = {
  nombre: string;
  instrucciones: string;
  Pantalla: ComponentType<PropsJuego<unknown>>;
  validar: (dato: unknown) => boolean;
  puntuaciones?: (dato: unknown) => Record<string, number>;
  etiquetaRonda?: (dato: unknown) => string | null;
};

function PantallaMemorama(props: PropsJuego<unknown>) {
  return esEstadoMemorama(props.estado) ? (
    <TableroMemorama {...props} estado={props.estado} />
  ) : null;
}

function PantallaPalabra(props: PropsJuego<unknown>) {
  return esEstadoPalabra(props.estado) ? (
    <TableroPalabra {...props} estado={props.estado} />
  ) : null;
}

function PantallaAsientos(props: PropsJuego<unknown>) {
  return esEstadoAsientos(props.estado) ? (
    <TableroAsientos {...props} estado={props.estado} />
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
    etiquetaRonda: (dato) =>
      esEstadoMemorama(dato) && dato.round > 1
        ? "Desempate · Tres parejas más"
        : null,
  },
  palabra: {
    nombre: "Adivina la palabra",
    instrucciones:
      "Acierta dos palabras de cine para ganar. En cada turno puedes elegir una letra o escribir la respuesta completa. Cada intento cambia el turno; completar una palabra vale un punto.",
    Pantalla: PantallaPalabra,
    validar: esEstadoPalabra,
    puntuaciones: (dato) => (esEstadoPalabra(dato) ? dato.scores : {}),
    etiquetaRonda: (dato) =>
      esEstadoPalabra(dato)
        ? `Palabra ${dato.round} de 3 · Gana quien llegue a 2`
        : null,
  },
  asientos: {
    nombre: "Asiento explosivo",
    instrucciones:
      "Hay una bomba escondida entre 12 sillas. Elijan un asiento por turno. Los seguros llevan una palomita verde; quien encuentre la bomba pierde.",
    Pantalla: PantallaAsientos,
    validar: esEstadoAsientos,
  },
};
