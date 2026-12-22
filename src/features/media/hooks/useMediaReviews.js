import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getMediaReviews,
  postReview,
  postComment,
  deleteReview,
  deleteComment,
  toggleLikeReview,
  getComments,
  updateReview,
  updateComment,
  getUserFollowing,
} from '@shared/api/api';
import { useToast } from '@shared/context/useToast';
import { useAuth } from '@shared/context/useAuth';
import {
  buildPendingReview,
  confirmReview,
  mergeFetchedReviews,
  normalizeReviews,
} from '@features/media/utils/reviewList';

export function useMediaReviews(mediaId) {
  const toast = useToast();
  const { user } = useAuth();

  const [reviews, setReviews] = useState([]);
  const [followingList, setFollowingList] = useState([]);

  const currentMediaId = useRef(mediaId);
  currentMediaId.current = mediaId;
  const likeTimeouts = useRef({});
  const likeClickCounts = useRef({});

  const fetchReviews = useCallback(
    async () => normalizeReviews(await getMediaReviews(mediaId)),
    [mediaId],
  );

  useEffect(() => {
    let active = true;
    setReviews([]);
    fetchReviews()
      .catch(() => [])
      .then((data) => active && setReviews((prev) => mergeFetchedReviews(prev, data)));
    return () => {
      active = false;
    };
  }, [fetchReviews]);

  useEffect(() => {
    if (!user?.username) return;
    getUserFollowing(user.username)
      .then((data) => setFollowingList(Array.isArray(data) ? data : []))
      .catch(() => setFollowingList([]));
  }, [user?.username]);

  const refreshAfterPost = async () => {
    try {
      const updated = await fetchReviews();
      if (currentMediaId.current === mediaId) {
        setReviews((prev) => mergeFetchedReviews(prev, updated));
      }
    } catch {
      toast.error('Erro', 'Publicada, mas a lista não atualizou. Recarregue a página.');
    }
  };

  const handlePostReview = async (media, rating, text) => {
    if (!user) return toast.error('Login necessário', 'Entre para avaliar.');
    const pending = buildPendingReview({ user, mediaId, rating, text });
    setReviews((prev) => [pending, ...prev]);
    let created;
    try {
      created = await postReview({ ...media, mediaId, rating, text });
    } catch (error) {
      setReviews((prev) => prev.filter((r) => r.id !== pending.id));
      toast.error('Erro', error?.message || 'Não foi possível publicar.');
      throw error;
    }
    setReviews((prev) => confirmReview(prev, pending.id, created?.id));
    toast.success('Publicado', created?.updated ? 'Review atualizada' : 'Sua avaliação foi enviada!');
    refreshAfterPost();
  };

  const handleEditReview = async (reviewId, newText, newRating) => {
    try {
      await updateReview(reviewId, {
        text: newText,
        rating: newRating !== null ? Number(newRating) : null,
      });
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, text: newText, rating: newRating !== null ? Number(newRating) : null, isEdited: true }
            : r
        )
      );
      toast.success('Editado', 'Sua publicação foi atualizada.');
    } catch {
      toast.error('Erro', 'Não foi possível editar.');
    }
  };

  const handlePostReply = async (reviewId, text, parentId = null) => {
    if (!user) return toast.error('Login necessário', 'Entre para responder.');
    try {
      await postComment({ reviewId, text, parentId });
      toast.success('Respondido', 'Seu comentário foi enviado.');
      const comments = await getComments(reviewId);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, replies: comments, commentsCount: (r.commentsCount || 0) + 1 }
            : r
        )
      );
    } catch {
      toast.error('Erro', 'Não foi possível enviar a resposta.');
    }
  };

  const handleEditReply = async (commentId, newText, reviewId) => {
    try {
      await updateComment(commentId, { text: newText });
      const comments = await getComments(reviewId);
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, replies: comments } : r))
      );
      toast.success('Editado', 'Resposta atualizada.');
    } catch {
      toast.error('Erro', 'Não foi possível editar resposta.');
    }
  };

  const handleDeleteReview = async (reviewId) => {
    try {
      await deleteReview(reviewId);
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      toast.success('Apagado', 'Avaliação removida.');
    } catch {
      toast.error('Erro', 'Não foi possível apagar.');
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await deleteComment(commentId);
      setReviews((prev) =>
        prev.map((r) => {
          const has = r.replies?.some((c) => c.id === commentId);
          if (!has) return r;
          return {
            ...r,
            replies: r.replies.filter((c) => c.id !== commentId),
            commentsCount: Math.max(0, (r.commentsCount || 0) - 1),
          };
        })
      );
      toast.success('Apagado', 'Resposta removida.');
    } catch {
      toast.error('Erro', 'Não foi possível apagar a resposta.');
    }
  };

  const handleLikeReview = async (reviewId) => {
    if (!user) return toast.error('Login necessário', 'Entre para curtir.');

    likeClickCounts.current[reviewId] = (likeClickCounts.current[reviewId] || 0) + 1;

    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== reviewId) return r;
        const next = !r.isLikedByCurrentUser;
        return {
          ...r,
          isLikedByCurrentUser: next,
          likesCount: Math.max(0, next ? (r.likesCount || 0) + 1 : (r.likesCount || 0) - 1),
        };
      })
    );

    if (likeTimeouts.current[reviewId]) clearTimeout(likeTimeouts.current[reviewId]);

    likeTimeouts.current[reviewId] = setTimeout(async () => {
      const clicks = likeClickCounts.current[reviewId] || 0;
      if (clicks % 2 !== 0) {
        try {
          await toggleLikeReview(reviewId);
        } catch {
          return;
        }
      }
      delete likeClickCounts.current[reviewId];
      delete likeTimeouts.current[reviewId];
    }, 1000);
  };

  const handleLoadReplies = async (reviewId) => {
    try {
      const comments = await getComments(reviewId);
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, replies: comments } : r))
      );
    } catch (error) {
      toast.error('Erro', error?.message || 'Não foi possível carregar as respostas.');
    }
  };

  return {
    reviews,
    followingList,
    actions: {
      handlePostReview,
      handleEditReview,
      handlePostReply,
      handleEditReply,
      handleDeleteReview,
      handleDeleteComment,
      handleLikeReview,
      handleLoadReplies,
    },
  };
}
