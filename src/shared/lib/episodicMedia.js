const EPISODIC_ID = /^(?:tv-)?(\d+)-s(\d+)(?:-e(\d+))?$/;

export function parseEpisodicId(mediaId) {
  const match = String(mediaId ?? "").match(EPISODIC_ID);
  if (!match) return null;
  const [, tvId, season, episode] = match;
  return { tvId, season: Number(season), episode: episode === undefined ? null : Number(episode) };
}

export function getEpisodicPath(mediaId) {
  const media = parseEpisodicId(mediaId);
  if (!media) return null;
  const seasonPath = `/app/tv/${media.tvId}/season/${media.season}`;
  return media.episode === null ? seasonPath : `${seasonPath}/episode/${media.episode}`;
}

export function getEpisodicLabel(mediaId) {
  const media = parseEpisodicId(mediaId);
  if (!media) return null;
  return media.episode === null ? `Temporada ${media.season}` : `T${media.season} · E${media.episode}`;
}

const KIND_LABELS = { tv: "Série", person: "Artista", episode: "Episódio", season: "Temporada" };

export function getMediaKindLabel(mediaId, mediaType) {
  const media = parseEpisodicId(mediaId);
  if (!media) return KIND_LABELS[mediaType] || "Filme";
  return media.episode === null ? `Temporada ${media.season}` : "Episódio";
}
