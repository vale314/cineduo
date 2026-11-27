import type { Metadata } from "next";
import Image from "next/image";

import portada from "../../public/cineduo-portada.png";

const title = "CineDuo - Dos países, una peli";
const description =
  "Encuentren películas y series disponibles para los dos, aunque estén en países distintos.";

const productionDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = productionDomain
  ? `https://${productionDomain}`
  : "http://localhost:3000";

const shareImage = {
  url: "/cineduo-compartir.jpg",
  width: 1200,
  height: 630,
  alt: "Pareja abrazada al atardecer con las banderas de México y Estados Unidos.",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { absolute: title },
  description,
  openGraph: {
    type: "website",
    locale: "es_MX",
    siteName: "CineDuo",
    url: "/",
    title,
    description,
    images: [shareImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [shareImage],
  },
};

export default function HomePage() {
  return (
    <div className="relative isolate min-h-svh bg-black text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96"
        style={{
          backgroundImage: `
            radial-gradient(circle at 24% 9%, #f58b9599 1px, transparent 2.8px),
            radial-gradient(circle at 74% 10%, #ffffff59 0.5px, transparent 1.8px),
            radial-gradient(circle at 53% 16%, #ffffff55 0.5px, transparent 1.8px),
            radial-gradient(circle at 11% 23%, #ffffff59 0.5px, transparent 1.8px),
            radial-gradient(circle at 89% 32%, #f58b9599 1px, transparent 2.8px),
            radial-gradient(circle at 93% 49%, #ffffff55 0.5px, transparent 1.8px),
            radial-gradient(ellipse 68% 92% at 45% 0%, #4b1117 0%, #28070b 48%, transparent 100%)
          `,
        }}
      />

      <div className="mx-auto flex min-h-svh max-w-xl flex-col px-5 pt-12 pb-10 lg:max-w-7xl lg:px-12">
        <header>
          <span className="text-2xl leading-none font-bold tracking-[-0.06em]">
            Cine<span className="text-[#eb535a]">Duo</span>
          </span>
        </header>

        <main className="mt-10 grid gap-7 lg:mt-0 lg:flex-1 lg:grid-cols-2 lg:content-center lg:items-center lg:gap-14 lg:py-10">
          <div>
            <p
              lang="en"
              className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-[#eb535a] uppercase"
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-current"
              />
              Coming soon
            </p>

            <h1 className="mt-4 text-4xl leading-[1.04] font-bold tracking-[-0.05em] sm:text-5xl lg:text-6xl xl:text-7xl">
              <span className="block">Dos países.</span>
              <span className="block">Una peli.</span>
            </h1>

            <p className="mt-4 max-w-[38ch] text-sm leading-relaxed text-zinc-300 sm:text-base lg:text-lg">
              {description}
            </p>
          </div>

          <div className="min-w-0 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
            <Image
              src={portada}
              alt="Una pareja abrazada al atardecer, envuelta en las banderas de México y Estados Unidos."
              className="block h-auto w-full"
              sizes="(min-width: 1280px) 564px, (min-width: 1024px) calc(50vw - 76px), (min-width: 576px) 536px, calc(100vw - 40px)"
              placeholder="blur"
              loading="eager"
              fetchPriority="high"
            />
          </div>
        </main>
      </div>
    </div>
  );
}
