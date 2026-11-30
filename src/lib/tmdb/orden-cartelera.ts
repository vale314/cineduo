export const ORDENES_CARTELERA = [
  { valor: "populares", etiqueta: "Más populares" },
  { valor: "estrenos", etiqueta: "Estrenos recientes" },
  { valor: "valoradas", etiqueta: "Mejor valoradas" },
  { valor: "titulo-az", etiqueta: "Título A–Z" },
  { valor: "titulo-za", etiqueta: "Título Z–A" },
] as const;

export type OrdenCartelera = (typeof ORDENES_CARTELERA)[number]["valor"];

export const ORDEN_PREDETERMINADO: OrdenCartelera = "populares";

export function normalizarOrden(valor: unknown): OrdenCartelera {
  return (
    ORDENES_CARTELERA.find((opcion) => opcion.valor === valor)?.valor ??
    ORDEN_PREDETERMINADO
  );
}
