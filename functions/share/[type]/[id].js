const ALLOWED_TYPES = new Set(["movie", "tv", "person", "episode", "season"]);
const PREVIEW_BOTS =
  /(whatsapp|telegrambot|twitterbot|facebookexternalhit|facebookcatalog|discordbot|linkedinbot|slackbot|viber|skype|googlebot|bingbot|applebot|duckduckbot|yandexbot|pinterestbot|snapchat|embedly|outbrain|quora|vkshare|w3c_validator|xing-contenttabreceiver|preview|crawler|spider|bot)/i;

function escapeHtml(str) {
  if (typeof str !== "string") return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
}

function buildFetchUrl(backendUrl, type, id) {
  if (type === "episode") {
    const match = id.match(/^(\d+)-s(\d+)-e(\d+)$/);
    if (!match) return null;
    const [, tvId, season, episode] = match;
    return `${backendUrl}/tmdb/details/tv/${tvId}/season/${season}/episode/${episode}`;
  }
  if (type === "season") {
    const match = id.match(/^(\d+)-s(\d+)$/);
    if (!match) return null;
    const [, tvId, season] = match;
    return `${backendUrl}/tmdb/details/tv/${tvId}/season/${season}`;
  }
  if (/^\d+$/.test(id)) {
    return `${backendUrl}/tmdb/details/${type}/${id}`;
  }
  return null;
}

function buildInternalRoute(type, id) {
  if (type === "episode") {
    const match = id.match(/^(\d+)-s(\d+)-e(\d+)$/);
    if (match) {
      const [, tvId, season, episode] = match;
      return `/app/tv/${tvId}/season/${season}/episode/${episode}`;
    }
  }
  if (type === "season") {
    const match = id.match(/^(\d+)-s(\d+)$/);
    if (match) {
      const [, tvId, season] = match;
      return `/app/tv/${tvId}/season/${season}`;
    }
  }
  return `/app/${type}/${id}`;
}

function renderHtml({ title, description, image, shareUrl, redirectUrl }) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description.substring(0, 200));
  const safeImage = escapeHtml(image);
  const safeShareUrl = escapeHtml(shareUrl);
  const safeRedirectUrl = escapeHtml(redirectUrl);

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>${safeTitle} | CineSorte</title>
  <meta name="description" content="${safeDesc}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${safeShareUrl}">
  <meta property="og:title" content="${safeTitle} | CineSorte">
  <meta property="og:description" content="${safeDesc}">
  <meta property="og:image" content="${safeImage}">
  <meta property="twitter:card" content="summary_large_image">
  <meta property="twitter:url" content="${safeShareUrl}">
  <meta property="twitter:title" content="${safeTitle} | CineSorte">
  <meta property="twitter:description" content="${safeDesc}">
  <meta property="twitter:image" content="${safeImage}">
  <meta http-equiv="refresh" content="0;url=${safeRedirectUrl}">
</head>
<body>
  <noscript>
    <a href="${safeRedirectUrl}">Clique aqui para continuar</a>
  </noscript>
</body>
</html>`;
}

function renderFallback(host, redirectUrl) {
  const safeRedirectUrl = escapeHtml(redirectUrl);
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>CineSorte</title>
  <meta property="og:title" content="CineSorte">
  <meta property="og:description" content="Sua jornada cinematográfica começa aqui.">
  <meta property="og:image" content="https://${host}/logo.png">
  <meta http-equiv="refresh" content="0;url=${safeRedirectUrl}">
</head>
<body>
  <noscript>
    <a href="${safeRedirectUrl}">Clique aqui para continuar</a>
  </noscript>
</body>
</html>`;
}

function htmlResponse(html, cacheControl) {
  const headers = { "Content-Type": "text/html; charset=utf-8" };
  if (cacheControl) headers["Cache-Control"] = cacheControl;
  return new Response(html, { headers });
}

async function buildPreview(env, type, id) {
  const host = env.PRODUCTION_HOST || "cinesorte.com";
  const shareUrl = `https://${host}/share/${type}/${id}`;
  const redirectUrl = `https://${host}${buildInternalRoute(type, id)}`;

  const fetchUrl = buildFetchUrl(env.VITE_API_BASE_URL, type, id);
  if (!fetchUrl) return htmlResponse(renderFallback(host, redirectUrl));

  try {
    const response = await fetch(fetchUrl, { signal: AbortSignal.timeout(5000) });

    if (!response.ok) throw new Error(`TMDB status ${response.status}`);

    const media = await response.json();

    const title = media.title || media.name || "CineSorte";
    const description =
      media.overview ||
      media.biography ||
      "Sua jornada cinematográfica continua aqui.";
    const imagePath =
      media.backdrop_path ||
      media.poster_path ||
      media.profile_path ||
      media.still_path ||
      "";
    const image = imagePath
      ? `https://image.tmdb.org/t/p/w1280${imagePath}`
      : `https://${host}/logo.png`;

    return htmlResponse(
      renderHtml({ title, description, image, shareUrl, redirectUrl }),
      "s-maxage=86400, stale-while-revalidate=3600",
    );
  } catch {
    return htmlResponse(renderFallback(host, redirectUrl), "s-maxage=300");
  }
}

export async function onRequest(context) {
  const { request, env, params } = context;
  if (!PREVIEW_BOTS.test(request.headers.get("user-agent") || "")) {
    return context.next();
  }

  const { type, id } = params;
  if (!ALLOWED_TYPES.has(type) || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return new Response("Parâmetros inválidos.", { status: 400 });
  }

  const { origin, pathname } = new URL(request.url);
  const cacheKey = new Request(`${origin}${pathname}`);
  const cached = await caches.default.match(cacheKey);
  if (cached) return cached;

  const response = await buildPreview(env, type, id);
  if (request.method === "GET" && response.headers.has("Cache-Control")) {
    context.waitUntil(caches.default.put(cacheKey, response.clone()));
  }
  return response;
}
