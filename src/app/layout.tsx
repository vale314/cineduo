import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { Suspense } from "react";
import {
  IDIOMA_PREDETERMINADO,
  SCRIPT_IDIOMA_DOCUMENTO,
} from "@/lib/i18n/config";
import { obtenerIdioma } from "@/lib/i18n/server";
import IdiomaDocumento from "./components/idioma-documento";
import PiePagina from "./components/pie-pagina";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CineDuo – Dos países, una peli",
  description:
    "Encuentren películas y series disponibles para los dos, aunque estén en países distintos.",
};

async function PreferenciasYPiePagina() {
  const idioma = await obtenerIdioma();
  return (
    <>
      <IdiomaDocumento idioma={idioma} />
      <PiePagina idioma={idioma} />
    </>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={IDIOMA_PREDETERMINADO}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Script
          id="cineduo-idioma-documento"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: SCRIPT_IDIOMA_DOCUMENTO }}
        />
        {children}
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="mt-auto h-16 shrink-0 bg-black"
            />
          }
        >
          <PreferenciasYPiePagina />
        </Suspense>
      </body>
    </html>
  );
}
