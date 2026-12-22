import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  getEpisodeDetails,
  getMovieDetails,
  getSeasonDetails,
  getWatchProgress,
} from '@shared/api/api';
import { useToast } from '@shared/context/useToast';
import { useAuth } from '@shared/context/useAuth';
import { useMediaReviews } from '@features/media/hooks/useMediaReviews';

export function useEpisodeDetailsLogic() {
  const { id: tvId, seasonNumber, episodeNumber } = useParams();
  const toast = useToast();
  const { user } = useAuth();

  const [episode, setEpisode] = useState(null);
  const [tvShow, setTvShow] = useState(null);
  const [seasonData, setSeasonData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [watchProgress, setWatchProgress] = useState(null);

  const uniqueMediaId = `tv-${tvId}-s${seasonNumber}-e${episodeNumber}`;
  const { reviews, followingList, actions } = useMediaReviews(uniqueMediaId);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const progressPromise = user?.username ? getWatchProgress() : Promise.resolve([]);

        const [episodeData, tvShowData, loadedSeason, progressItems] = await Promise.all([
          getEpisodeDetails(tvId, seasonNumber, episodeNumber),
          getMovieDetails('tv', tvId),
          getSeasonDetails(tvId, seasonNumber),
          progressPromise,
        ]);

        setEpisode(episodeData);
        setTvShow(tvShowData);
        setSeasonData(loadedSeason);
        setWatchProgress((Array.isArray(progressItems) ? progressItems : []).find((item) => String(item.tmdbId) === String(tvId) && Number(item.seasonNumber) === Number(seasonNumber) && Number(item.episodeNumber) === Number(episodeNumber)) || null);
      } catch {
        toast.error('Erro', 'Não foi possível carregar o episódio.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [tvId, seasonNumber, episodeNumber, toast, user?.username]);

  const handlePostReview = (rating, text) =>
    actions.handlePostReview({
      mediaType: 'episode',
      mediaTitle: `${episode.name} (S${seasonNumber}E${episodeNumber})`,
      posterPath: episode.still_path || seasonData?.poster_path || tvShow?.poster_path,
      backdropPath: episode.still_path || tvShow?.backdrop_path || seasonData?.poster_path || '',
    }, rating, text);

  return {
    episode,
    tvShow,
    seasonData,
    reviews,
    followingList,
    loading,
    tvId,
    seasonNumber,
    episodeNumber,
    watchProgress,
    user,
    actions: { ...actions, handlePostReview },
  };
}
