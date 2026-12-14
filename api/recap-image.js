const TMDB_IMAGE_PATH = /^\/[a-zA-Z0-9._/-]+\.(?:jpg|jpeg|png|webp)$/i;

export default async function handler(req, res) {
  const imagePath = String(req.query?.path || "");

  if (!TMDB_IMAGE_PATH.test(imagePath) || imagePath.includes("..")) {
    res.status(400).send("Caminho de imagem inválido.");
    return;
  }

  try {
    const response = await fetch(`https://image.tmdb.org/t/p/w500${imagePath}`, {
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      res.status(response.status).send("Imagem não encontrada.");
      return;
    }

    const contentType = response.headers.get("content-type") || "image/jpeg";
    const imageBuffer = Buffer.from(await response.arrayBuffer());
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, s-maxage=604800, stale-while-revalidate=86400");
    res.setHeader("Content-Length", imageBuffer.length);
    res.status(200).send(imageBuffer);
  } catch {
    res.status(502).send("Não foi possível carregar a imagem.");
  }
}

