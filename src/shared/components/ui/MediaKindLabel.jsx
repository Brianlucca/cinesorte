import { useSeriesName } from "@shared/hooks/useSeriesName";
import { getMediaKindLabel } from "@shared/lib/episodicMedia";

export default function MediaKindLabel({ mediaId, mediaType, title = "" }) {
  const seriesName = useSeriesName(mediaId);
  const label = getMediaKindLabel(mediaId, mediaType);
  return seriesName && !title.includes(seriesName) ? `${label} · ${seriesName}` : label;
}
