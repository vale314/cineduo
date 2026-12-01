import type { Idioma } from "./config";

const es = {
  comun: {
    inicio: "CineDuo, inicio",
    creadoPor: "Creado por",
    sitioCreador: "Valentin Codeworks, abrir sitio web en otra pestaña",
  },
  cuenta: {
    menu: "Menú de cuenta",
    etiqueta: "Cuenta",
    perfil: "Mi perfil",
    salas: "Mis salas",
    favoritos: "Favoritos",
    plataformas: "Cambiar plataformas",
    salir: "Cerrar sesión",
  },
  perfil: {
    tituloNuevo: "Crea tu perfil",
    tituloEditar: "Mi perfil",
    descripcion:
      "Tu país determina el catálogo que usa CineDuo al elegir plataformas.",
    idioma: "Idioma / Language",
    ayudaIdioma:
      "Elige el idioma que prefieres para CineDuo. Puedes cambiarlo después.",
    nombre: "Tu nombre",
    nombrePlaceholder: "Nombre o apodo",
    pais: "¿En qué país ves streaming?",
    paises: { MX: "México", US: "Estados Unidos" },
    errorDatos: "Escribe tu nombre y elige un país y un idioma.",
    errorGuardar: "No pudimos guardar tu perfil. Inténtalo otra vez.",
    guardado: "Perfil guardado.",
    guardarCambios: "Guardar cambios",
    guardarContinuar: "Guardar y continuar",
    guardando: "Guardando…",
  },
};

export type Textos = typeof es;

const en: Textos = {
  comun: {
    inicio: "CineDuo, home",
    creadoPor: "Created by",
    sitioCreador: "Valentin Codeworks, open website in a new tab",
  },
  cuenta: {
    menu: "Account menu",
    etiqueta: "Account",
    perfil: "My profile",
    salas: "My rooms",
    favoritos: "Favorites",
    plataformas: "Change streaming services",
    salir: "Sign out",
  },
  perfil: {
    tituloNuevo: "Create your profile",
    tituloEditar: "My profile",
    descripcion:
      "Your country determines the catalog CineDuo uses when you choose streaming services.",
    idioma: "Idioma / Language",
    ayudaIdioma:
      "Choose your preferred language for CineDuo. You can change it later.",
    nombre: "Your name",
    nombrePlaceholder: "Name or nickname",
    pais: "Which country do you stream in?",
    paises: { MX: "Mexico", US: "United States" },
    errorDatos: "Enter your name and choose a country and a language.",
    errorGuardar: "We couldn't save your profile. Please try again.",
    guardado: "Profile saved.",
    guardarCambios: "Save changes",
    guardarContinuar: "Save and continue",
    guardando: "Saving…",
  },
};

const textos: Record<Idioma, Textos> = { es, en };

export function obtenerTextos(idioma: Idioma): Textos {
  return textos[idioma];
}
