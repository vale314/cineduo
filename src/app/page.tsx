import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import styles from "./inicio.module.css";

export const metadata: Metadata = {
  title: "CineDuo · Dos países. Una peli.",
  description:
    "Encuentren películas y series disponibles para los dos, guarden sus favoritos y rétense a elegir su próxima peli, aunque estén en países distintos.",
};

const ICONOS = {
  corazon:
    "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
  pantalla: "M3 4h18v13H3zM8 21h8M12 17v4",
  personas:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  jugar: "m9 4 12 8-12 8V4Z",
  mundo:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3a17 17 0 0 1 0 18 17 17 0 0 1 0-18Z",
  enlace:
    "m10 13 4-4M8.5 15.5l-1 1a4 4 0 0 1-5.7-5.7l4-4a4 4 0 0 1 5.7 0M15.5 8.5l1-1a4 4 0 1 1 5.7 5.7l-4 4a4 4 0 0 1-5.7 0",
  check: "m5 12 4 4L19 6",
  chispa: "m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z",
  cartas: "M5 5h13v16H5zM9 2h12v15M9 10l5 6M14 10l-5 6",
  letras: "M3 18 8 6l5 12M5 14h6M16 7h5l-5 10h5",
  asiento:
    "M6 14V5a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v9M4 10v8h16v-8M4 14h16M7 18v4M17 18v4",
  estrella:
    "m12 2 3.1 6.3 7 .9-5 4.9 1.2 6.9-6.3-3.3-6.3 3.3 1.2-6.9-5-4.9 7-.9L12 2Z",
};

function Icono({
  nombre,
  className,
}: {
  nombre: keyof typeof ICONOS;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={ICONOS[nombre]} />
    </svg>
  );
}

function Marca({ pie = false }: { pie?: boolean }) {
  return (
    <Link
      href="#inicio"
      aria-label="CineDuo, inicio"
      className={`${styles.marca} ${pie ? styles.marcaPie : ""}`}
    >
      Cine<span>Duo</span>
    </Link>
  );
}

function Estrellas({ cantidad }: { cantidad: number }) {
  return (
    <span
      className={styles.estrellas}
      aria-label={`${cantidad} de 5 estrellas`}
    >
      {[1, 2, 3, 4, 5].map((numero) => (
        <svg
          key={numero}
          aria-hidden="true"
          viewBox="0 0 24 24"
          className={numero <= cantidad ? styles.estrellaActiva : ""}
        >
          <path d={ICONOS.estrella} />
        </svg>
      ))}
    </span>
  );
}

const PREGUNTAS = [
  {
    titulo: "¿Cómo sabemos qué podemos ver los dos?",
    respuesta:
      "Cada uno elige su país y las plataformas que tiene. CineDuo compara ambas selecciones y muestra películas y series disponibles para los dos, incluso si cada uno las encuentra en un servicio diferente.",
  },
  {
    titulo: "¿Podemos usarlo si vivimos en el mismo país?",
    respuesta:
      "Sí. También sirve para encontrar coincidencias cuando viven en el mismo país y tienen plataformas diferentes. Actualmente pueden elegir México o Estados Unidos.",
  },
  {
    titulo: "¿Las películas se reproducen dentro de CineDuo?",
    respuesta:
      "CineDuo les ayuda a elegir y les muestra dónde puede ver el título cada uno. La película o serie se reproduce desde sus propias plataformas; CineDuo no sincroniza la reproducción. Los tráileres sí se pueden consultar desde la ficha.",
  },
  {
    titulo: "¿Qué pasa con nuestros favoritos y calificaciones?",
    respuesta:
      "La lista es de ambos y muestra quién agregó cada título. Pueden separar películas y series por ver o vistas, y cada uno puede guardar y editar su propia calificación de 1 a 5 estrellas.",
  },
];

export default function Home() {
  return (
    <div id="inicio" className={styles.inicio}>
      <a href="#contenido" className={styles.saltar}>
        Ir al contenido
      </a>

      <div className={styles.ambiente} aria-hidden="true" />

      <header className={styles.encabezado}>
        <div className={styles.barra}>
          <Marca />
          <nav aria-label="Navegación principal" className={styles.navegacion}>
            <a href="#como-funciona">Cómo funciona</a>
            <a href="#para-ustedes">Para ustedes</a>
            <a href="#preguntas">Preguntas</a>
          </nav>
          <Link href="/login" className={styles.entrar}>
            Entrar <span className={styles.entrarExtendido}>a CineDuo</span>
          </Link>
        </div>
      </header>

      <main id="contenido">
        <section
          className={`${styles.contenedor} ${styles.hero}`}
          aria-labelledby="titulo-inicio"
        >
          <div className={styles.heroTexto}>
            <p className={styles.antetitulo}>
              <span className={styles.dosCirculos} aria-hidden="true" />
              SU PRÓXIMA CITA EMPIEZA AQUÍ
            </p>

            <h1 id="titulo-inicio" className={styles.titulo}>
              Dos países.
              <br />
              <span>Una peli.</span>
            </h1>

            <p className={styles.descripcionHero}>
              La distancia ya es suficiente.
              <br />
              Elegir qué ver juntos debería ser fácil.
            </p>
            <p className={styles.explicacionHero}>
              Encuentren películas y series disponibles para los dos, aunque
              estén en países distintos.
            </p>

            <div className={styles.accionesHero}>
              <Link href="/login" className={styles.botonPrincipal}>
                Encontrar nuestra peli
              </Link>
              <a href="#como-funciona" className={styles.botonSecundario}>
                <Icono nombre="jugar" />
                Así funciona
              </a>
            </div>

            <div className={styles.firmaHero}>
              <span className={styles.paises} aria-hidden="true">
                <span>MX</span>
                <span>US</span>
              </span>
              <p>
                Dos lugares. <strong>El mismo plan.</strong>
              </p>
            </div>
          </div>

          <figure className={styles.heroImagen}>
            <div className={styles.resplandorImagen} aria-hidden="true" />
            <div className={styles.marcoImagen}>
              <div className={styles.recorteImagen}>
                <Image
                  src="/images/cineduo-portada-original.png"
                  alt="Una pareja abrazada al atardecer, cubierta con las banderas de México y Estados Unidos."
                  width={1536}
                  height={1024}
                  preload
                  sizes="(max-width: 759px) 224vw, 1250px"
                  className={styles.ilustracionOriginal}
                />
              </div>
              <div className={styles.sombraImagen} aria-hidden="true" />
              <figcaption className={styles.pieImagen}>
                <span>Lejos, pero en la misma escena.</span>
                <Icono nombre="corazon" />
              </figcaption>
            </div>
            <div className={styles.etiquetaImagen} aria-hidden="true">
              <Icono nombre="enlace" />
              <span>Una conexión. Su próxima peli.</span>
            </div>
          </figure>
        </section>

        <div className={`${styles.contenedor} ${styles.promesas}`}>
          <span>
            <Icono nombre="mundo" />
            Coincidencias entre países
          </span>
          <span>
            <Icono nombre="corazon" />
            Una lista para los dos
          </span>
          <span>
            <Icono nombre="chispa" />
            Retos para decidir
          </span>
        </div>

        <section
          id="como-funciona"
          className={`${styles.contenedor} ${styles.como}`}
          aria-labelledby="titulo-como"
        >
          <div className={styles.comoTexto}>
            <p className={styles.antetitulo}>EL PLAN, SIN LAS VUELTAS</p>
            <h2 id="titulo-como" className={styles.tituloSeccion}>
              Menos buscar.
              <br />
              <span>Más estar juntos.</span>
            </h2>
            <p className={styles.descripcionSeccion}>
              Esa peli está en tu Netflix, pero no en el suyo. Con CineDuo,
              empiecen por las que sí pueden ver ambos.
            </p>

            <ol className={styles.pasos}>
              <li>
                <span className={styles.iconoPaso}>
                  <Icono nombre="personas" />
                </span>
                <div>
                  <h3>Creen su sala</h3>
                  <p>
                    Compartan el enlace o el código y reúnanse en el mismo
                    lugar.
                  </p>
                </div>
              </li>
              <li>
                <span className={styles.iconoPaso}>
                  <Icono nombre="pantalla" />
                </span>
                <div>
                  <h3>Elijan sus plataformas</h3>
                  <p>Cada uno indica su país y los servicios que tiene.</p>
                </div>
              </li>
              <li>
                <span className={styles.iconoPaso}>
                  <Icono nombre="jugar" />
                </span>
                <div>
                  <h3>Encuentren su próxima peli</h3>
                  <p>
                    Exploren sus coincidencias, vean el tráiler y elijan dónde
                    verla.
                  </p>
                </div>
              </li>
            </ol>
          </div>

          <div
            className={styles.salaEjemplo}
            aria-label="Ejemplo de cómo coinciden las selecciones de una sala"
          >
            <div className={styles.cabeceraEjemplo}>
              <span>
                <Icono nombre="personas" />
                Su sala
              </span>
              <span className={styles.etiquetaEjemplo}>VISTA DE EJEMPLO</span>
            </div>
            <div className={styles.seleccionesEjemplo}>
              <div className={styles.personaEjemplo}>
                <span className={`${styles.avatar} ${styles.avatarUno}`}>
                  T
                </span>
                <h3>Tú</h3>
                <p>México</p>
                <div className={styles.plataformasEjemplo}>
                  <span>Netflix</span>
                  <span>Disney+</span>
                </div>
              </div>
              <span className={styles.unionEjemplo} aria-hidden="true">
                <Icono nombre="enlace" />
              </span>
              <div className={styles.personaEjemplo}>
                <span className={`${styles.avatar} ${styles.avatarDos}`}>
                  <Icono nombre="corazon" />
                </span>
                <h3>Tu pareja</h3>
                <p>Estados Unidos</p>
                <div className={styles.plataformasEjemplo}>
                  <span>Prime Video</span>
                  <span>Netflix</span>
                </div>
              </div>
            </div>
            <div className={styles.lineasConexion} aria-hidden="true">
              <span />
              <span />
            </div>
            <div className={styles.coincidenciaEjemplo}>
              <span className={styles.iconoCoincidencia}>
                <Icono nombre="check" />
              </span>
              <div>
                <strong>Una cartelera para los dos.</strong>
                <p>Cada quien en su plataforma. La misma peli.</p>
              </div>
            </div>
            <p className={styles.notaEjemplo}>
              Solo títulos disponibles para ambos según sus selecciones.
            </p>
          </div>
        </section>

        <section
          id="para-ustedes"
          className={`${styles.contenedor} ${styles.paraUstedes}`}
          aria-labelledby="titulo-ustedes"
        >
          <div className={styles.introUstedes}>
            <p className={styles.antetitulo}>MUCHO MÁS QUE ELEGIR</p>
            <h2 id="titulo-ustedes" className={styles.tituloSeccion}>
              Su próxima peli.
              <br />
              <span>Y todas las que siguen.</span>
            </h2>
          </div>

          <div className={styles.experiencias}>
            <article className={styles.favoritos}>
              <div className={styles.textoExperiencia}>
                <span className={styles.iconoExperiencia}>
                  <Icono nombre="corazon" />
                </span>
                <h3>
                  El «hay que verla»
                  <br />
                  ahora tiene dónde vivir.
                </h3>
                <p>
                  Una lista compartida para guardar películas y series. Sepan
                  quién agregó cada título y pongan sus propias estrellas
                  después de verlo.
                </p>
              </div>
              <div
                className={styles.listaEjemplo}
                aria-label="Ejemplo de una lista compartida"
              >
                <div className={styles.tituloLista}>
                  <span>Sus favoritos</span>
                  <Icono nombre="corazon" />
                </div>
                <div className={styles.filaLista}>
                  <span
                    className={`${styles.posterEjemplo} ${styles.posterUno}`}
                    aria-hidden="true"
                  >
                    <Icono nombre="mundo" />
                  </span>
                  <div>
                    <strong>La próxima peli</strong>
                    <span>Agregada por ti</span>
                  </div>
                  <span className={styles.estadoPendiente}>Por ver</span>
                </div>
                <div className={styles.filaLista}>
                  <span
                    className={`${styles.posterEjemplo} ${styles.posterDos}`}
                    aria-hidden="true"
                  >
                    <Icono nombre="chispa" />
                  </span>
                  <div>
                    <strong>Su última noche de cine</strong>
                    <span>Agregada por tu pareja</span>
                  </div>
                  <Icono nombre="check" className={styles.listaCheck} />
                </div>
                <div className={styles.calificacionesEjemplo}>
                  <div>
                    <span>Tú</span>
                    <Estrellas cantidad={4} />
                  </div>
                  <div>
                    <span>Tu pareja</span>
                    <Estrellas cantidad={5} />
                  </div>
                </div>
                <p className={styles.notaMini}>
                  Así se ven sus listas y calificaciones.
                </p>
              </div>
            </article>

            <article className={styles.retos}>
              <div className={styles.textoExperiencia}>
                <span className={styles.iconoExperiencia}>
                  <Icono nombre="chispa" />
                </span>
                <h3>
                  ¿No se deciden?
                  <br />
                  <span>Que decida un reto.</span>
                </h3>
                <p>
                  Reten a su pareja por una peli. Elijan un juego o dejen que la
                  ruleta lo haga. Un poco de competencia también es un buen
                  plan.
                </p>
              </div>
              <div className={styles.juegosEjemplo}>
                <div className={styles.retoEtiqueta}>
                  <span className={styles.dosCirculos} aria-hidden="true" />
                  RETO DE LA NOCHE
                </div>
                <div className={styles.juegos}>
                  <div>
                    <Icono nombre="cartas" />
                    <span>Memorama</span>
                  </div>
                  <div>
                    <Icono nombre="letras" />
                    <span>Adivina la palabra</span>
                  </div>
                  <div>
                    <Icono nombre="asiento" />
                    <span>Asiento explosivo</span>
                  </div>
                </div>
                <Link href="/login" className={styles.botonReto}>
                  <Icono nombre="chispa" />
                  Retar a mi pareja
                </Link>
              </div>
            </article>
          </div>
        </section>

        <section
          id="preguntas"
          className={`${styles.contenedor} ${styles.preguntas}`}
          aria-labelledby="titulo-preguntas"
        >
          <div>
            <p className={styles.antetitulo}>ANTES DE LAS PALOMITAS</p>
            <h2 id="titulo-preguntas" className={styles.tituloSeccion}>
              Por si se lo
              <br />
              <span>estaban preguntando.</span>
            </h2>
          </div>
          <div className={styles.listaPreguntas}>
            {PREGUNTAS.map((pregunta) => (
              <details key={pregunta.titulo} className={styles.pregunta}>
                <summary>
                  {pregunta.titulo}
                  <span aria-hidden="true" className={styles.mas} />
                </summary>
                <p>{pregunta.respuesta}</p>
              </details>
            ))}
          </div>
        </section>

        <section
          className={`${styles.contenedor} ${styles.cierre}`}
          aria-labelledby="titulo-cierre"
        >
          <span className={styles.circulosCierre} aria-hidden="true">
            <span />
            <span />
          </span>
          <p className={styles.antetitulo}>LA PELI ES SOLO EL PRETEXTO</p>
          <h2 id="titulo-cierre">
            Lo bonito es
            <br />
            <span>elegirla juntos.</span>
          </h2>
          <p>
            Ustedes ponen las palomitas.
            <br />
            Nosotros les ayudamos con el «¿qué vemos?».
          </p>
          <Link href="/login" className={styles.botonPrincipal}>
            Empezar nuestro plan
          </Link>
          <span className={styles.notaCierre}>
            Dos países. Una peli. Ustedes dos.
          </span>
        </section>
      </main>

      <footer className={`${styles.contenedor} ${styles.pie}`}>
        <div>
          <Marca pie />
          <p>La distancia se queda fuera de la función.</p>
        </div>
        <div className={styles.enlacesPie}>
          <a href="#como-funciona">Cómo funciona</a>
          <Link href="/login">Entrar</Link>
        </div>
        <p className={styles.creditos}>
          Datos de películas y series de TMDB.
          <br />
          Disponibilidad de JustWatch vía TMDB.
        </p>
      </footer>
    </div>
  );
}
