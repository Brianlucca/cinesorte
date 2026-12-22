import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { getSeasonDetails, getMovieDetails, getWatchProgress } from '@shared/api/api';
import { useToast } from '@shared/context/useToast';
import { useAuth } from '@shared/context/useAuth';
import { useMediaReviews } from '@features/media/hooks/useMediaReviews';

export function useSeasonDetailsLogic() {
  const { id, seasonNumber } = useParams();
  const toast = useToast();
  const { user } = useAuth();

  const [seasonData, setSeasonData] = useState(null);
  const [tvShow, setTvShow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [watchProgress, setWatchProgress] = useState([]);
  const reviewsMediaId = `tv-${id}-s${seasonNumber}`;
  const { reviews, followingList, actions } = useMediaReviews(reviewsMediaId);

  useEffect(() => {
    let active = true;

    async function loadData() {
      setLoading(true);
      try {
        const [season, show] = await Promise.all([
          getSeasonDetails(id, seasonNumber),
          getMovieDetails('tv', id),
        ]);
        setSeasonData(season);
        setTvShow(show);
      } catch {
        toast.error('Erro', 'Não foi possível carregar os episódios.');
      } finally {
        setLoading(false);
      }
    }
    loadData();

    setWatchProgress([]);
    if (user) {
      getWatchProgress()
        .then((progress) => {
          if (active) setWatchProgress(Array.isArray(progress) ? progress : []);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [id, seasonNumber, toast, user]);

  const handlePostReview = (rating, text) =>
    actions.handlePostReview({
      mediaType: 'season',
      mediaTitle: `${tvShow?.name || 'Série'} - Temporada ${seasonNumber}`,
      posterPath: seasonData?.poster_path || tvShow?.poster_path || '',
      backdropPath: tvShow?.backdrop_path || seasonData?.poster_path || '',
    }, rating, text);

  return {
    seasonData,
    tvShow,
    loading,
    tvId: id,
    watchProgress,
    reviewsMediaId,
    reviews,
    followingList,
    actions: { ...actions, handlePostReview },
  };
}
