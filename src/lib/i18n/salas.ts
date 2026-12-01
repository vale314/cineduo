import type { Idioma } from "./config";

const es = {
  inicio: "CineDuo, inicio",
  misSalas: "Mis salas",
  volverASalas: "← Mis salas",
  saludo: "Hola,",
  catalogoPais: "Tu catálogo es el de {pais}.",
  paises: { MX: "México", US: "Estados Unidos" },
  crearSala: "Crear sala",
  resumenLimites: "Salas creadas: {total}/4 · En espera: {pendientes}/2",
  limiteSalas: "Has alcanzado el máximo de 4 salas creadas.",
  limitePendientes:
    "Ya tienes 2 salas esperando a alguien. Comparte una invitación o borra una para crear otra.",
  borrarSala: "Borrar sala",
  borrarSalaNombre: "Borrar la sala {nombre}",
  confirmarBorradoTitulo: "¿Borrar esta sala?",
  confirmarBorradoDescripcion:
    "Se eliminará «{nombre}» y su invitación dejará de funcionar.",
  cancelarBorrado: "Cancelar",
  borrandoSala: "Borrando…",
  errorBorrarSala: "No pudimos borrar la sala. Inténtalo de nuevo.",
  salaNoDisponible:
    "Esta sala ya no está disponible para borrar. Es posible que tu pareja haya entrado.",
  errorSesionBorrar: "Tu sesión terminó. Inicia sesión de nuevo.",
  tienesInvitacion: "Tienes una invitación",
  entrarConCodigo: "Entrar con código",
  codigoInvitacion: "Código de invitación",
  codigoPlaceholder: "12 caracteres",
  entrarSala: "Entrar a la sala",
  codigoInvalido: "Código inválido o sala completa.",
  errorOperacion: "No se pudo completar la operación. Intenta otra vez.",
  salasGuardadas: "Salas guardadas",
  salaDe: "Sala de: {miembros}",
  salaCodigo: "Sala {codigo}",
  parejaEntro: "Tu pareja ya entró",
  esperandoPareja: "Esperando a tu pareja",
  sinSalas: "Todavía no tienes salas.",
  esperaListo: "La cartelera se abrirá cuando tu pareja pulse Listo.",
  errorRegresar: "No pudimos regresar a la selección. Inténtalo otra vez.",
  regresarSeleccion: "Regresar a selección",
  misPlataformas: "Mis plataformas",
  invitaPareja: "Invita a tu pareja",
  seleccionaPlataformas: "Selecciona tus plataformas",
  marcaServicios: "Marca los servicios que tienes.",
  errorCargarPlataformas:
    "No pudimos cargar las plataformas. Recarga la página para volver a intentar.",
  fuentePlataformas: "Datos de plataformas de JustWatch vía TMDB.",
  errorSeleccion: "Marca al menos una plataforma disponible en tu país.",
  errorGuardar: "No pudimos guardar tus plataformas. Inténtalo otra vez.",
  parejaLista: "Tu pareja ya está lista. Faltas tú.",
  listo: "Listo",
  comparteEnlace: "Comparte el enlace para que tu pareja entre a la sala.",
  esperandoEntrada: "Esperando a que tu pareja entre…",
  tituloCompartir: "Tu invitación a CineDuo",
  compartirEnlace: "Compartir enlace",
  enlaceCopiar: "Enlace para copiar",
};

export type TextosSalas = typeof es;

const en: TextosSalas = {
  inicio: "CineDuo, home",
  misSalas: "My rooms",
  volverASalas: "← My rooms",
  saludo: "Hi,",
  catalogoPais: "Your catalog is based on {pais}.",
  paises: { MX: "Mexico", US: "United States" },
  crearSala: "Create room",
  resumenLimites: "Created rooms: {total}/4 · Waiting: {pendientes}/2",
  limiteSalas: "You've reached the limit of 4 rooms you can create.",
  limitePendientes:
    "You already have 2 rooms waiting for someone. Share an invitation or delete one to create another.",
  borrarSala: "Delete room",
  borrarSalaNombre: "Delete the room {nombre}",
  confirmarBorradoTitulo: "Delete this room?",
  confirmarBorradoDescripcion:
    "“{nombre}” will be deleted and its invitation will stop working.",
  cancelarBorrado: "Cancel",
  borrandoSala: "Deleting…",
  errorBorrarSala: "We couldn't delete the room. Please try again.",
  salaNoDisponible:
    "This room can no longer be deleted. Your partner may have joined.",
  errorSesionBorrar: "Your session has expired. Please sign in again.",
  tienesInvitacion: "You have an invitation",
  entrarConCodigo: "Join with a code",
  codigoInvitacion: "Invitation code",
  codigoPlaceholder: "12 characters",
  entrarSala: "Join room",
  codigoInvalido: "Invalid code or the room is full.",
  errorOperacion: "We couldn't complete the action. Please try again.",
  salasGuardadas: "Saved rooms",
  salaDe: "Room for: {miembros}",
  salaCodigo: "Room {codigo}",
  parejaEntro: "Your partner has joined",
  esperandoPareja: "Waiting for your partner",
  sinSalas: "You don't have any rooms yet.",
  esperaListo: "The catalog will open when your partner taps Ready.",
  errorRegresar:
    "We couldn't return to the selection screen. Please try again.",
  regresarSeleccion: "Back to selection",
  misPlataformas: "My streaming services",
  invitaPareja: "Invite your partner",
  seleccionaPlataformas: "Select your streaming services",
  marcaServicios: "Select the streaming services you have.",
  errorCargarPlataformas:
    "We couldn't load the streaming services. Reload the page to try again.",
  fuentePlataformas: "Streaming availability data from JustWatch via TMDB.",
  errorSeleccion:
    "Select at least one streaming service available in your country.",
  errorGuardar: "We couldn't save your streaming services. Please try again.",
  parejaLista: "Your partner is ready. It's your turn.",
  listo: "Ready",
  comparteEnlace: "Share the link so your partner can join the room.",
  esperandoEntrada: "Waiting for your partner to join…",
  tituloCompartir: "Your CineDuo invitation",
  compartirEnlace: "Share link",
  enlaceCopiar: "Link to copy",
};

const textos: Record<Idioma, TextosSalas> = { es, en };

export function obtenerTextosSalas(idioma: Idioma): TextosSalas {
  return textos[idioma];
}

export function formatearTextoSalas(
  plantilla: string,
  valores: Record<string, string>,
): string {
  return plantilla.replace(/\{(\w+)\}/g, (coincidencia, clave: string) =>
    Object.prototype.hasOwnProperty.call(valores, clave)
      ? valores[clave]
      : coincidencia,
  );
}
