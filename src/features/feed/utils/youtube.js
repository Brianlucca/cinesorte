const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"]);
const PATH_PREFIXES = new Set(["shorts", "live", "embed"]);

function parseUrl(url) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function readVideoId(host, url) {
  const [first, second] = url.pathname.split("/").filter(Boolean);
  if (host === "youtu.be") return first;
  if (!YOUTUBE_HOSTS.has(host)) return null;
  if (first === "watch") return url.searchParams.get("v");
  return PATH_PREFIXES.has(first) ? second : null;
}

function readStartSeconds(url) {
  const hashTime = new URLSearchParams(url.hash.slice(1)).get("t");
  const value = url.searchParams.get("t") || url.searchParams.get("start") || hashTime || "";
  const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (!match) return 0;

  const [, hours = 0, minutes = 0, seconds = 0] = match;
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}

export function parseYouTubeLink(link) {
  const url = parseUrl(link);
  if (!url) return null;

  const id = readVideoId(url.hostname.replace(/^www\./, ""), url);
  return id && VIDEO_ID.test(id) ? { id, start: readStartSeconds(url) } : null;
}
