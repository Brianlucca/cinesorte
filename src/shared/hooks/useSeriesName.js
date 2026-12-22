import { useEffect, useState } from "react";
import { getMovieDetails } from "@shared/api/api";
import { parseEpisodicId } from "@shared/lib/episodicMedia";

export function useSeriesName(mediaId) {
  const tvId = parseEpisodicId(mediaId)?.tvId;
  const [series, setSeries] = useState(null);

  useEffect(() => {
    if (!tvId) return undefined;
    let active = true;
    getMovieDetails("tv", tvId)
      .then((show) => active && setSeries({ tvId, name: show?.name }))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tvId]);

  return series && series.tvId === tvId ? series.name : null;
}
