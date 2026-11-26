import "server-only";

type Pais = "MX" | "US";

type ProveedorTMDB = {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
};

export async function obtenerPlataformas(pais: Pais) {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;

  if (!token) {
    throw new Error("Falta TMDB_READ_ACCESS_TOKEN en .env.local");
  }

  async function consultar(tipo: "movie" | "tv") {
    const url = new URL(`https://api.themoviedb.org/3/watch/providers/${tipo}`);
    url.searchParams.set("watch_region", pais);

    const respuesta = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      next: { revalidate: 3600 },
    });

    if (!respuesta.ok) {
      throw new Error(`TMDB ${tipo}/${pais}: HTTP ${respuesta.status}`);
    }

    const { results } = (await respuesta.json()) as {
      results: ProveedorTMDB[];
    };

    return results;
  }

  const [peliculas, series] = await Promise.all([
    consultar("movie"),
    consultar("tv"),
  ]);

  const porId = new Map<number, ProveedorTMDB>();
  for (const proveedor of [...peliculas, ...series]) {
    porId.set(proveedor.provider_id, proveedor);
  }

  return [...porId.values()].map((proveedor) => ({
    id: proveedor.provider_id,
    nombre: proveedor.provider_name,
    logo: proveedor.logo_path,
  }));
}
