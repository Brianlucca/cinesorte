const TMDB_IMAGE_PATH = /^\/[a-zA-Z0-9._/-]+\.(?:jpg|jpeg|png|webp)$/i;

async function fetchImage(imagePath) {
  try {
    const response = await fetch(`https://image.tmdb.org/t/p/w500${imagePath}`, {
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return new Response("Imagem não encontrada.", { status: response.status });
    }

    return new Response(response.body, {
      headers: {
        "Content-Type": response.headers.get("content-type") || "image/jpeg",
        "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=86400",
      },
    });
  } catch {
    return new Response("Não foi possível carregar a imagem.", { status: 502 });
  }
}

export async function onRequestGet(context) {
  const { origin, pathname, searchParams } = new URL(context.request.url);
  const imagePath = searchParams.get("path") || "";

  if (!TMDB_IMAGE_PATH.test(imagePath) || imagePath.includes("..")) {
    return new Response("Caminho de imagem inválido.", { status: 400 });
  }

  const cacheKey = new Request(`${origin}${pathname}?path=${encodeURIComponent(imagePath)}`);
  const cached = await caches.default.match(cacheKey);
  if (cached) return cached;

  const response = await fetchImage(imagePath);
  if (response.ok) {
    context.waitUntil(caches.default.put(cacheKey, response.clone()));
  }
  return response;
}
