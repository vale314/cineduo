export default function Loading() {
  return (
    <main className="grid min-h-dvh w-full place-items-center bg-black px-6 text-white">
      <div role="status" className="flex flex-col items-center gap-5">
        <span className="sr-only">Cargando</span>

        <span
          aria-hidden="true"
          className="size-10 rounded-full border-[3px] border-[#ff4354]/20 border-t-[#ff4354] motion-safe:animate-spin"
        />

        <p className="text-2xl font-extrabold tracking-[-0.07em]">
          Cine<span className="text-[#ff4354]">Duo</span>
        </p>
      </div>
    </main>
  );
}
