import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getFollowingFeed,
  getTmdbSearch,
  postReview,
  deleteReview,
  deleteListShare,
  getUserReviewsOnly,
  getTrending,
  getRecommendations,
  getLatestTrailers,
  followUser,
  getSuggestions,
  searchUsers,
  getUserStats,
  getSharedListsFeed,
  toggleLikeReview,
  getComments,
  postComment,
  postFreePost,
  updateReview
} from '@shared/api/api';
import { useAuth } from '@shared/context/useAuth';
import { useToast } from '@shared/context/useToast';
import { useFreePostDraft } from './useFreePostDraft';

const WITH_POSTS = { includePosts: true };

export function useFeedLogic() {
  const { user } = useAuth();
  const toast = useToast();

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedType, setFeedType] = useState('following');
  const [hasMore, setHasMore] = useState(true);
  const [hasNewPosts, setHasNewPosts] = useState(false);

  const mineCursorRef = useRef(null);
  const feedCursorRef = useRef({
    following: null,
    collections: null,
  });
  const feedRequestIdRef = useRef(0);

  const [localUser, setLocalUser] = useState(user || {});
  const [suggestions, setSuggestions] = useState({ users: [], content: [] });
  const [recommendations, setRecommendations] = useState([]);
  const [trailers, setTrailers] = useState([]);

  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, reviewId: null, type: null });

  const [postStep, setPostStep] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [postText, setPostText] = useState('');
  const [freeText, setFreeText] = useFreePostDraft(user?.uid);
  const [rating, setRating] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState([]);

  const likeTimeouts = useRef({});
  const likeClickCounts = useRef({});

  useEffect(() => {
    async function syncUserStats() {
      if (user?.uid) {
        try {
          const stats = await getUserStats();
          setLocalUser(prev => {
            if (prev.followingCount === stats.followingCount && prev.followersCount === stats.followersCount) {
              return prev;
            }
            return { ...prev, ...user, ...stats };
          });
        } catch {
          setLocalUser(user);
        }
      }
    }
    syncUserStats();
  }, [user]);

  const normalizeItem = useCallback((item) => {
    let listItemsSafe = Array.isArray(item.listItems) ? item.listItems : [];
    const isList = item.type === 'list_share' || (item.listName && listItemsSafe.length > 0);
    const derivedType = isList ? 'list_share' : (item.type || 'review');

    return {
      ...item,
      type: derivedType,
      uniqueKey: `${derivedType}-${item.id}`,
      isLikedByCurrentUser: !!item.isLikedByCurrentUser,
      replies: item.replies || [],
      listItems: listItemsSafe,
      listCount: Number(item.listCount) || listItemsSafe.length || 0,
      listName: derivedType === 'list_share' ? (item.listName || "Coleção") : null,
      username: item.username || item.user?.username,
      userPhoto: item.userPhoto || item.user?.photoURL
    };
  }, []);

  const loadFeed = useCallback(async (currentPage = 1, isRefresh = false) => {
    const requestId = ++feedRequestIdRef.current;
    const requestedFeedType = feedType;

    if (currentPage === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      let data = [];
      let currentMineHasMore = false;
      let currentHasMore = false;

      if (requestedFeedType === 'following') {
        const cursor = isRefresh || currentPage === 1 ? null : feedCursorRef.current.following;
        const response = await getFollowingFeed(cursor, WITH_POSTS);
        data = response?.items || [];
        currentHasMore = response?.hasMore || false;
        if (requestId === feedRequestIdRef.current) {
          feedCursorRef.current.following = response?.nextCursor || null;
        }

      } else if (requestedFeedType === 'collections') {
        const cursor = isRefresh || currentPage === 1 ? null : feedCursorRef.current.collections;
        const response = await getSharedListsFeed(cursor);
        data = response?.items || [];
        currentHasMore = response?.hasMore || false;
        if (requestId === feedRequestIdRef.current) {
          feedCursorRef.current.collections = response?.nextCursor || null;
        }

      } else if (requestedFeedType === 'mine' && localUser?.username) {
        const cursor = isRefresh || currentPage === 1 ? null : mineCursorRef.current;
        const response = await getUserReviewsOnly(localUser.username, cursor, WITH_POSTS);
        const rawItems = response?.items || [];
        currentMineHasMore = response?.hasMore || false;
        if (requestId === feedRequestIdRef.current) {
          mineCursorRef.current = response?.nextCursor || null;
        }
        data = rawItems;
      }

      if (requestId !== feedRequestIdRef.current) return;

      const safeData = Array.isArray(data) ? data.map(normalizeItem) : [];

      const filteredData = safeData.filter(item => {
        if (item.type === 'list_share' && item.listCount === 0) return false;
        if (requestedFeedType === 'collections') return item.type === 'list_share';
        return true;
      });

      if (requestedFeedType === 'mine') {
        setHasMore(currentMineHasMore);
      } else {
        setHasMore(currentHasMore);
      }

      if (isRefresh || currentPage === 1) {
        setReviews(filteredData);
      } else {
        setReviews(prev => {
          const existingKeys = new Set(prev.map(r => r.uniqueKey));
          const uniqueNew = filteredData.filter(r => !existingKeys.has(r.uniqueKey));
          return [...prev, ...uniqueNew];
        });
      }
    } catch {
      if (requestId !== feedRequestIdRef.current) return;
      if (currentPage === 1) setReviews([]);
      setHasMore(false);
    } finally {
      if (requestId === feedRequestIdRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [feedType, localUser?.username, normalizeItem]);

  const getDateValue = (dateInput) => {
    if (!dateInput) return 0;
    if (dateInput._seconds) return dateInput._seconds * 1000;
    if (typeof dateInput.toDate === 'function') return dateInput.toDate().getTime();
    if (dateInput instanceof Date) return dateInput.getTime();
    return new Date(dateInput).getTime();
  };

  const checkForNewPosts = useCallback(async () => {
    if (loading || loadingMore || feedType === 'mine') return;
    try {
      let newData = [];

      if (feedType === 'following') {
        newData = (await getFollowingFeed(null, WITH_POSTS))?.items || [];
      } else if (feedType === 'collections') {
        newData = (await getSharedListsFeed())?.items || [];
      }

      const processedNew = (Array.isArray(newData) ? newData : []).map(item => ({
        id: item.id,
        createdAt: item.createdAt
      }));

      if (reviews.length === 0) {
        setHasNewPosts(processedNew.length > 0);
        return;
      }

      const latestReviewTime = getDateValue(reviews[0]?.createdAt);
      const hasNewer = processedNew.some(p => {
        const postTime = getDateValue(p.createdAt);
        return postTime > latestReviewTime && !reviews.some(r => r.id === p.id);
      });

      setHasNewPosts(hasNewer);
    } catch {
      setHasNewPosts(false);
    }
  }, [feedType, reviews, loading, loadingMore]);

  const loadNewPosts = async () => {
    try {
      setHasNewPosts(false);
      setReviews([]);
      await loadFeed(1, true);
    } catch {
      toast.error('Erro', 'Falha ao carregar novas postagens.');
    }
  };

  const handleSetFeedType = (type) => {
    if (feedType === type) return;
    feedRequestIdRef.current += 1;
    setFeedType(type);
    setReviews([]);
    setLoading(true);
    setLoadingMore(false);
    setHasMore(true);
    mineCursorRef.current = null;
    if (type === 'following' || type === 'collections') {
      feedCursorRef.current[type] = null;
    }
  };

  const loadMore = () => {
    if (!loading && !loadingMore && hasMore) {
      loadFeed(2, false);
    }
  };

  const loadSidebarData = useCallback(async () => {
    try {
      const [contentData, usersData] = await Promise.all([
        getTrending('week'),
        getSuggestions()
      ]);

      const validUsers = Array.isArray(usersData)
        ? usersData.filter(u => u.username !== localUser?.username)
        : [];

      setSuggestions({
        users: validUsers.slice(0, 5),
        content: Array.isArray(contentData) ? contentData.slice(0, 4) : []
      });
    } catch {
      // Sidebar suggestions are optional and should not block the feed.
    }
  }, [localUser?.username]);

  useEffect(() => {
    loadFeed(1, true);
  }, [loadFeed]);

  useEffect(() => {
    loadSidebarData();
  }, [loadSidebarData]);

  useEffect(() => {
    if (feedType !== 'following') {
      setRecommendations([]);
      setTrailers([]);
      return undefined;
    }

    let active = true;

    Promise.allSettled([
      getRecommendations('movie'),
      getRecommendations('tv'),
      getLatestTrailers(),
    ]).then((results) => {
      if (!active) return;

      const seen = new Set();
      const items = results.slice(0, 2).flatMap((result, index) => {
        if (result.status !== 'fulfilled') return [];

        const value = result.value;
        const mediaItems = Array.isArray(value)
          ? value
          : Array.isArray(value?.results)
            ? value.results
            : [];
        const mediaType = index === 0 ? 'movie' : 'tv';

        return mediaItems
          .filter((item) => item?.id && (item.poster_path || item.backdrop_path))
          .map((item) => ({ ...item, media_type: item.media_type || mediaType }))
          .filter((item) => {
            const key = `${item.media_type}:${item.id}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
      });

      setRecommendations(items);

      const trailerResult = results[2];
      if (trailerResult.status !== 'fulfilled') {
        setTrailers([]);
        return;
      }

      const trailerItems = Array.isArray(trailerResult.value)
        ? trailerResult.value
        : Array.isArray(trailerResult.value?.results)
          ? trailerResult.value.results
          : [];
      setTrailers(trailerItems.filter((item) => item?.id && item.trailerKey && item.backdrop_path));
    });

    return () => {
      active = false;
    };
  }, [feedType]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (!document.hidden && reviews.length > 0 && feedType !== 'mine') {
        checkForNewPosts();
      }
    }, 180000);
    return () => clearInterval(interval);
  }, [checkForNewPosts, reviews.length, feedType]);

  useEffect(() => {
    const delay = setTimeout(async () => {
      if (searchQuery.trim().length > 2) {
        try {
          const data = await getTmdbSearch(searchQuery);
          const results = Array.isArray(data) ? data : (data.results || []);
          setSearchResults(results.filter(i => i.poster_path || i.profile_path).slice(0, 5));
        } catch { setSearchResults([]); }
      } else { setSearchResults([]); }
    }, 500);
    return () => clearTimeout(delay);
  }, [searchQuery]);

  useEffect(() => {
    const delay = setTimeout(async () => {
      if (userSearchQuery.trim().length > 1) {
        try {
          const data = await searchUsers(userSearchQuery);
          const results = Array.isArray(data) ? data : [];
          setUserSearchResults(results.filter(u => u.username !== user?.username).slice(0, 5));
        } catch { setUserSearchResults([]); }
      } else { setUserSearchResults([]); }
    }, 400);
    return () => clearTimeout(delay);
  }, [userSearchQuery, user]);

  const handleOpenPostModal = () => { resetPostForm(); setIsPostModalOpen(true); };
  const handleClosePostModal = () => { setIsPostModalOpen(false); resetPostForm(); };

  const resetPostForm = () => {
    setPostStep(1);
    setSearchQuery('');
    setSearchResults([]);
    setSelectedMedia(null);
    setPostText('');
    setRating(null);
  };

  const handleSelectMedia = (item) => { setSelectedMedia(item); setPostStep(2); };

  const handlePostSubmit = async () => {
    if (!postText.trim()) return toast.error('Atenção', 'Escreva algo sobre o título.');
    if (!selectedMedia) return toast.error('Erro', 'Selecione um filme ou série.');

    setIsSubmitting(true);
    try {
      const created = await postReview({
        mediaId: selectedMedia.id.toString(),
        mediaType: selectedMedia.media_type || 'movie',
        mediaTitle: selectedMedia.title || selectedMedia.name || "Sem Título",
        posterPath: selectedMedia.poster_path || selectedMedia.profile_path || "",
        backdropPath: selectedMedia.backdrop_path || selectedMedia.profile_path || "",
        rating: rating === null ? null : Number(rating),
        text: postText
      });
      toast.success('Publicado', created?.updated ? 'Review atualizada' : 'Sua avaliação foi postada!');
      handleClosePostModal();
      showMyPosts();
    } catch {
      toast.error('Erro', 'Falha ao publicar avaliação. Verifique os dados.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const showMyPosts = () => {
    if (feedType !== 'mine') return handleSetFeedType('mine');
    mineCursorRef.current = null;
    return loadFeed(1, true);
  };

  const handleFreePostSubmit = async () => {
    if (!freeText.trim()) return toast.error('Atenção', 'Escreva algo antes de publicar.');

    setIsSubmitting(true);
    try {
      await postFreePost(freeText.trim());
      setFreeText('');
      toast.success('Publicado', 'Sua publicação está no feed!');
      handleClosePostModal();
      showMyPosts();
    } catch (error) {
      toast.error('Erro', error?.message || 'Falha ao publicar.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFollowUser = async (targetUsername) => {
    if (!targetUsername) return;
    try {
      await followUser(targetUsername);
      toast.success('Seguindo', 'Você começou a seguir este usuário.');

      setLocalUser(prev => ({ ...prev, followingCount: (prev.followingCount || 0) + 1 }));
      setSuggestions(prev => ({ ...prev, users: prev.users.filter(u => u.username !== targetUsername) }));
      setUserSearchResults(prev => prev.filter(u => u.username !== targetUsername));

      const stats = await getUserStats();
      setLocalUser(prev => ({ ...prev, ...stats }));

      if (feedType === 'following') loadFeed(1, true);
    } catch {
      toast.error('Erro', 'Não foi possível seguir.');
    }
  };

  const promptDelete = (reviewId, type) => setDeleteModal({ isOpen: true, reviewId, type });

  const confirmDelete = async () => {
    const { reviewId, type } = deleteModal;
    try {
      if (type === 'list_share') {
        await deleteListShare(reviewId);
      } else {
        await deleteReview(reviewId);
      }
      setReviews(prev => prev.filter(r => r.id !== reviewId));
      toast.success('Removido', 'Publicação apagada.');
    } catch {
      toast.error('Erro', 'Não foi possível apagar. Tente novamente.');
    } finally {
      setDeleteModal({ isOpen: false, reviewId: null, type: null });
    }
  };

  const handleEdit = async (item, text) => {
    try {
      // Só o texto: o back mantém a nota atual.
      await updateReview(item.id, { text });
      setReviews(prev => prev.map(r => r.id === item.id ? { ...r, text, isEdited: true } : r));
      toast.success('Editado', 'Sua publicação foi atualizada.');
      return true;
    } catch (error) {
      toast.error('Erro', error?.message || 'Não foi possível salvar a edição.');
      return false;
    }
  };

  const handleLike = async (reviewId) => {
    likeClickCounts.current[reviewId] = (likeClickCounts.current[reviewId] || 0) + 1;
    setReviews(prev => prev.map(r => {
      if (r.id === reviewId) {
        const isCurrentlyLiked = !!r.isLikedByCurrentUser;
        const currentCount = Number(r.likesCount) || 0;
        const nextState = !isCurrentlyLiked;
        const nextCount = Math.max(0, nextState ? currentCount + 1 : currentCount - 1);
        return { ...r, isLikedByCurrentUser: nextState, likesCount: nextCount };
      }
      return r;
    }));

    if (likeTimeouts.current[reviewId]) clearTimeout(likeTimeouts.current[reviewId]);
    likeTimeouts.current[reviewId] = setTimeout(async () => {
      const clicks = likeClickCounts.current[reviewId] || 0;
      if (clicks % 2 !== 0) {
        try {
          await toggleLikeReview(reviewId);
        } catch {
          // Keep the optimistic like state; the next feed refresh will reconcile it.
        }
      }
      delete likeClickCounts.current[reviewId];
      delete likeTimeouts.current[reviewId];
    }, 1000);
  };

  const handleLoadComments = async (reviewId) => {
    try {
      const comments = await getComments(reviewId);
      setReviews(prev => prev.map(r => r.id === reviewId ? { ...r, replies: comments } : r));
    } catch {
      toast.error("Erro", "Falha ao carregar comentários.");
    }
  };

  const handleComment = async (reviewId, text) => {
    try {
      await postComment({ reviewId, text });
    } catch (error) {
      toast.error('Erro', error?.message || 'Falha ao comentar.');
      return false;
    }

    setReviews(prev => prev.map(r => r.id === reviewId ? { ...r, commentsCount: (Number(r.commentsCount) || 0) + 1 } : r));
    await handleLoadComments(reviewId);
    return true;
  };

  return {
    user: localUser,
    state: {
      reviews, loading, loadingMore, hasMore, hasNewPosts, feedType, suggestions, recommendations, trailers,
      isPostModalOpen, deleteModal,
      postForm: { step: postStep, query: searchQuery, results: searchResults, media: selectedMedia, text: postText, freeText, rating, isSubmitting },
      userSearch: { query: userSearchQuery, results: userSearchResults }
    },
    actions: {
      setFeedType: handleSetFeedType, loadMore, loadNewPosts, setSearchQuery, setPostText, setFreeText, setRating,
      handleOpenPostModal, handleClosePostModal, handleSelectMedia, handlePostSubmit, handleFreePostSubmit, setPostStep,
      handleFollowUser, promptDelete, confirmDelete,
      closeDeleteModal: () => setDeleteModal({ isOpen: false, reviewId: null, type: null }),
      setUserSearchQuery, handleEdit, handleLike, handleLoadComments, handleComment
    }
  };
}
