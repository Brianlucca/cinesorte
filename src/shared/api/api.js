import axios from "axios";
import {
  DASHBOARD_BECAUSE_CACHE_PREFIX,
  DASHBOARD_SECTIONS_CACHE_PREFIX,
} from "@shared/lib/localCacheKeys";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

const responseCache = new Map();
const pendingGets = new Map();

const stableParams = (params = {}) => JSON.stringify(
  Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .sort(([left], [right]) => left.localeCompare(right)),
);

const cachedGet = (url, options = {}, ttl = 60000) => {
  const key = `${url}:${stableParams(options.params)}`;
  const cached = responseCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.data);
  if (pendingGets.has(key)) return pendingGets.get(key);

  const request = api.get(url, options)
    .then((data) => {
      if (pendingGets.get(key) === request) {
        responseCache.set(key, { data, expiresAt: Date.now() + ttl });
      }
      return data;
    })
    .finally(() => {
      if (pendingGets.get(key) === request) pendingGets.delete(key);
    });

  pendingGets.set(key, request);
  return request;
};

export const clearApiCache = (prefix = "") => {
  for (const cache of [responseCache, pendingGets]) {
    for (const key of cache.keys()) {
      if (!prefix || key.startsWith(prefix)) cache.delete(key);
    }
  }
};

const invalidateTasteRecommendations = () => {
  clearApiCache("/tmdb/recommendations/");

  try {
    [DASHBOARD_SECTIONS_CACHE_PREFIX, DASHBOARD_BECAUSE_CACHE_PREFIX].forEach((prefix) => {
      Object.keys(localStorage)
        .filter((key) => key.startsWith(prefix))
        .forEach((key) => localStorage.removeItem(key));
    });
  } catch {
    // Recommendations can still refresh through their normal expiration.
  }
};

api.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    const status = error.response ? error.response.status : null;

    if (status === 401) {
      window.dispatchEvent(
        new CustomEvent("cinesorte:session-expired", {
          detail: {
            message: error.response?.data?.message || "Sessão expirada ou usuário não autenticado.",
          },
        })
      );
    }

    const message = error.response?.data?.message || error.message || "Erro desconhecido.";

    return Promise.reject({ status, message, originalError: error });
  }
);

export const login = (credentials) => api.post("/users/login", credentials).then((data) => {
  clearApiCache();
  return data;
});
export const getPasskeyAuthenticationOptions = (email) => api.post("/users/passkeys/authentication/options", { email });
export const verifyPasskeyAuthentication = (data) => api.post("/users/passkeys/authentication/verify", data).then((response) => {
  clearApiCache();
  return response;
});
export const getPasskeyRegistrationOptions = () => api.post("/users/passkeys/registration/options");
export const verifyPasskeyRegistration = (data) => api.post("/users/passkeys/registration/verify", data);
export const getPasskeys = () => api.get("/users/passkeys");
export const deletePasskey = (passkeyId) => api.delete(`/users/passkeys/${encodeURIComponent(passkeyId)}`);
export const googleAuth = (data) => api.post("/users/auth/google", data).then((response) => {
  clearApiCache();
  return response;
});
export const register = (userData) => api.post("/users/register", userData);
export const resendVerificationEmail = (email) => api.post("/users/resend-verification-email", { email });
export const logout = () => api.post("/users/logout").finally(() => clearApiCache());
export const getMe = () => cachedGet("/users/me", { timeout: 8000 }, 10000);
export const getSecurityOverview = (params = {}) => api.get("/users/security", { params });
export const revokeExtensionDevice = (tokenId) => api.delete(`/users/security/extensions/${tokenId}`);
export const verifyCurrentPassword = (data) => api.post("/users/security/verify-password", data);
export const requestEmailChange = (data) => api.post("/users/security/change-email", data);
export const confirmEmailChange = (token) => api.post("/users/security/confirm-email-change", { token });
export const changePassword = (data) => api.post("/users/security/change-password", data);
export const linkGoogleAccount = (data) => api.post("/users/security/link-google", data);
export const linkPasswordAccount = (data) => api.post("/users/security/link-password", data);
export const updateProfile = (data) => api.put("/users/me", data).then((response) => {
  clearApiCache("/users/me:");
  return response;
});
export const deleteAccount = (confirmText) => api.delete("/users/me", { data: { confirmText } }).finally(() => clearApiCache());
export const acceptTerms = (version) => api.post("/users/terms", { version });
export const getPublicProfile = (username) => api.get(`/users/profile/${username}`);
export const requestPasswordReset = (email) => api.post("/users/reset-password", { email });
export const searchUsers = (query, signal) => api.get("/users/search", { params: { query }, signal });

export const getUserLists = (username) => api.get(`/users/lists/${username}`);
export const createOrUpdateList = (listData) => api.post("/users/lists", listData);
export const cloneList = (data) => api.post("/users/lists/clone", data);
export const addMediaToList = (listId, mediaItem) => api.post("/users/lists/add", { listId, mediaItem });
export const moveMediaBetweenLists = (data) => api.post("/users/lists/move", data);
export const removeMediaFromList = (listId, mediaId, mediaType) =>
  api.delete(`/users/lists/${listId}/media/${mediaId}`, { params: mediaType ? { mediaType } : undefined });
export const deleteList = (listId) => api.delete(`/users/lists/${listId}`);

export const followUser = (targetUsername) => api.post("/social/follow", { targetUserId: targetUsername });
export const unfollowUser = (targetUsername) => api.delete(`/social/unfollow/${targetUsername}`);
export const checkFollowStatus = (targetUsername) => api.get(`/social/check-follow/${targetUsername}`);
export const getUserStats = () => api.get("/social/stats");
export const getProfileStats = (userId) => api.get(`/social/profile-stats/${userId}`);
export const getUserFollowers = (userId) => api.get(`/social/followers/${userId}`);
export const getUserFollowing = (userId) => api.get(`/social/following/${userId}`);
export const getUserFollowersPage = (userId, cursor = null) =>
  api.get(`/social/followers/${userId}`, { params: { paged: true, ...(cursor ? { cursor } : {}) } });
export const getUserFollowingPage = (userId, cursor = null) =>
  api.get(`/social/following/${userId}`, { params: { paged: true, ...(cursor ? { cursor } : {}) } });
export const getSuggestions = () => cachedGet("/social/suggestions", {}, 60000);
export const getMatchPercentage = (targetUsername) => api.get(`/social/match/${targetUsername}`);
export const blockUser = (username) => api.post("/social/blocks", { username });
export const unblockUser = (username) => api.delete(`/social/blocks/${username}`);
export const getBlockStatus = (username) => api.get(`/social/blocks/${username}/status`);
export const getBlockedUsers = () => api.get("/social/blocks");

export const getGlobalFeed = (cursor = null) => cachedGet("/social/feed/global", { params: cursor ? { cursor } : {} }, 15000);
export const getFollowingFeed = (cursor = null, { includePosts = false } = {}) =>
  cachedGet("/social/feed/following", { params: { ...(cursor && { cursor }), ...(includePosts && { includePosts: 1 }) } }, 15000);
export const getSharedListsFeed = (cursor = null) => cachedGet("/social/feed/collections", { params: cursor ? { cursor } : {} }, 15000);
export const getLinkPreview = (url) => cachedGet("/social/link-preview", { params: { url } }, 600000);
export const shareList = (data) => api.post("/social/share-list", data);
const clearFeedCache = (response) => {
  clearApiCache("/social/feed/");
  return response;
};
export const deleteListShare = (shareId) => api.delete(`/social/share-list/${shareId}`).then(clearFeedCache);
export const getListDetails = (username, listId) => api.get(`/social/lists/${username}/${listId}`);

export const getMediaReviews = (mediaId, { includeEpisodic = false } = {}) =>
  cachedGet(`/social/reviews/${mediaId}`, includeEpisodic ? { params: { includeEpisodic: 1 } } : {}, 15000);
const clearReviewCache = (response) => {
  clearApiCache("/social/reviews/");
  return response;
};

export const getFriendRatings = (mediaId, mediaType) =>
  cachedGet(`/social/reviews/${mediaId}/friends`, { params: { mediaType } }, 60000);
export const getRatingDistribution = () => api.get("/social/rating-distribution");

export const getUserReviews = (username, lastCreatedAt) =>
  api.get(`/social/user-reviews/${username}${lastCreatedAt ? `?lastCreatedAt=${lastCreatedAt}` : ""}`);

export const getUserReviewsOnly = (username, lastCreatedAt, { includePosts = false } = {}) =>
  api.get(`/social/reviews-only/${username}`, {
    params: { ...(lastCreatedAt && { lastCreatedAt }), ...(includePosts && { includePosts: 1 }) },
  });

export const getUserReviewsCount = (username) =>
  api.get(`/social/reviews-count/${username}`);

export const postReview = (reviewData) => api.post("/social/reviews", reviewData).then((response) => {
  invalidateTasteRecommendations();
  clearReviewCache();
  clearApiCache("/social/feed/");
  return response;
});
export const postFreePost = (text) => api.post("/social/posts", { text }).then((response) => {
  clearApiCache("/social/feed/following");
  return response;
});
export const updateReview = (reviewId, data) => api.put(`/social/reviews/${reviewId}`, data).then((response) => {
  invalidateTasteRecommendations();
  clearReviewCache();
  clearApiCache("/social/feed/");
  return response;
});
export const deleteReview = (reviewId) => api.delete(`/social/reviews/${reviewId}`).then((response) => {
  invalidateTasteRecommendations();
  clearReviewCache();
  clearApiCache("/social/feed/following");
  return response;
});
export const toggleLikeReview = (reviewId) => api.post(`/social/reviews/${reviewId}/like`).then(clearFeedCache).then(clearReviewCache);
export const getComments = (reviewId) => api.get(`/social/comments/${reviewId}`);
export const postComment = (data) => api.post("/social/comments", data).then(clearFeedCache).then(clearReviewCache);
export const updateComment = (commentId, data) => api.put(`/social/comments/${commentId}`, data).then(clearReviewCache);
export const deleteComment = (commentId) => api.delete(`/social/comments/${commentId}`).then(clearReviewCache);

export const recordInteraction = (data) => api.post("/users/interact", data).then((response) => {
  invalidateTasteRecommendations();
  return response;
});
export const getUserInteractions = () => api.get("/users/interactions");
export const getMediaInteraction = (mediaId) => cachedGet(`/users/interactions/${mediaId}`, {}, 15000);
const clearInteractionCache = (mediaId) => (response) => {
  clearApiCache(`/users/interactions/${mediaId}:`);
  return response;
};
export const addRewatch = (mediaId, data) =>
  api.post(`/users/interactions/${encodeURIComponent(mediaId)}/rewatches`, data).then(clearInteractionCache(mediaId));
export const deleteRewatch = (mediaId, rewatchId) =>
  api.delete(`/users/interactions/${encodeURIComponent(mediaId)}/rewatches/${encodeURIComponent(rewatchId)}`)
    .then(clearInteractionCache(mediaId));
export const getWatchDiary = (year) => api.get("/users/diary", { params: { year } });
export const getWatchProgress = () => api.get("/watch-progress");
export const getExtensionStatus = () => api.get("/watch-progress/extension/status");
export const createExtensionPairingCode = () => api.post("/watch-progress/pairing-codes");
export const deleteWatchProgress = (id) => api.delete(`/watch-progress/${id}`);
export const reconcileRatedReviews = () => api.post("/users/interactions/reconcile-rated-reviews").then((response) => {
  clearApiCache("/users/me:");
  return response;
});

export const getMovieDetails = (type, id) => cachedGet(`/tmdb/details/${type}/${id}`, {}, 10 * 60 * 1000);
export const getPersonTaggedImages = (id, page = 1) =>
  cachedGet(`/tmdb/details/person/${id}/tagged-images`, { params: { page } }, 10 * 60 * 1000);
export const getPersonFilmography = (id, page = 1) =>
  cachedGet(`/tmdb/details/person/${id}/filmography`, { params: { page } }, 10 * 60 * 1000);
export const getPersonExternalIds = (id) => api.get(`/tmdb/details/person/${id}/external_ids`).catch(() => ({}));
export const getSeasonDetails = (tvId, seasonNumber) => cachedGet(`/tmdb/details/tv/${tvId}/season/${seasonNumber}`, {}, 10 * 60 * 1000);
export const getEpisodeDetails = (tvId, seasonNumber, episodeNumber) =>
  cachedGet(`/tmdb/details/tv/${tvId}/season/${seasonNumber}/episode/${episodeNumber}`, {}, 10 * 60 * 1000);
export const getProviders = (type, id) => cachedGet(`/tmdb/providers/${type}/${id}`, {}, 10 * 60 * 1000);
export const getTrending = (timeWindow) => cachedGet(`/tmdb/trending/${timeWindow}`, { timeout: 12000 }, 5 * 60 * 1000);
export const getDiscover = (params) => cachedGet("/tmdb/discover", { params }, 5 * 60 * 1000);
export const getChristmas = (mediaType) =>
  cachedGet("/tmdb/christmas", { params: { media_type: mediaType } }, 30 * 60 * 1000);
export const getNowPlaying = () => cachedGet("/tmdb/now-playing", {}, 5 * 60 * 1000);
export const getTmdbSearch = (query, language) => cachedGet(
  "/tmdb/search",
  { params: { query: query.trim(), language } },
  2 * 60 * 1000,
);
export const getGenres = () => cachedGet("/tmdb/genres", {}, 24 * 60 * 60 * 1000);
export const getRecommendations = (mediaType) => cachedGet(`/tmdb/recommendations/${mediaType}`, {}, 5 * 60 * 1000);
export const getLatestTrailers = () => cachedGet("/tmdb/latest-trailers", {}, 10 * 60 * 1000);
export const getAnimeReleases = () => cachedGet("/tmdb/anime-releases", {}, 10 * 60 * 1000);
export const getAnimations = () => cachedGet("/tmdb/animations", {}, 10 * 60 * 1000);

export const getNotifications = () => api.get("/notifications");
export const getUnreadCount = () => api.get("/notifications/count");
export const markNotificationRead = (notificationId) => api.put(`/notifications/${notificationId}/read`);

export const getMessageConversations = () => api.get("/messages/conversations");
export const getHiddenOwnedMessageGroups = () => api.get("/messages/conversations/hidden-owned");
export const createDirectConversation = (data) => api.post("/messages/conversations/direct", data);
export const createGroupConversation = (data) => api.post("/messages/conversations/group", data);
export const getConversationMessages = (conversationId, params = {}) =>
  api.get(`/messages/conversations/${conversationId}/messages`, { params });
export const sendConversationMessage = (conversationId, data) =>
  api.post(`/messages/conversations/${conversationId}/messages`, data);
export const markConversationRead = (conversationId) => api.post(`/messages/conversations/${conversationId}/read`);
export const restoreMessageConversation = (conversationId) => api.post(`/messages/conversations/${conversationId}/restore`);
export const updateGroupConversation = (conversationId, data) =>
  api.patch(`/messages/conversations/${conversationId}/group`, data);
export const addGroupMembers = (conversationId, data) =>
  api.post(`/messages/conversations/${conversationId}/members`, data);
export const removeGroupMember = (conversationId, memberId) =>
  api.delete(`/messages/conversations/${conversationId}/members/${memberId}`);
export const deleteMessageConversation = (conversationId) =>
  api.delete(`/messages/conversations/${conversationId}`);
export const deleteMessageGroup = (conversationId) =>
  api.delete(`/messages/conversations/${conversationId}/group`);
export const getMessageUnreadCount = () => api.get("/messages/unread-count");

export const createWatchPartyRoom = (data) => api.post("/watch-party/rooms", data);
export const getMyWatchPartyRooms = () => api.get("/watch-party/rooms/mine");
export const getPublicWatchPartyRooms = () => api.get("/watch-party/rooms/public");
export const getFollowingWatchPartyRooms = () => api.get("/watch-party/rooms/following");
export const getAccessibleLiveWatchPartyRooms = () => api.get("/watch-party/rooms/accessible-live");
export const getProfileLiveWatchPartyRoom = (username) =>
  api.get(`/watch-party/rooms/profile/${encodeURIComponent(username)}/live`);
export const getWatchPartyLiveVersion = () => api.get("/watch-party/rooms/live-version");
export const getWatchPartyRoom = (roomId) => api.get(`/watch-party/rooms/${roomId}`);
export const joinWatchPartyRoom = (code) => api.post("/watch-party/rooms/join", { code });
export const updateWatchPartyRoom = (roomId, data) => api.patch(`/watch-party/rooms/${roomId}`, data);
export const resetWatchPartyInviteCode = (roomId) => api.post(`/watch-party/rooms/${roomId}/reset-code`);
export const deleteWatchPartyRoom = (roomId) => api.delete(`/watch-party/rooms/${roomId}`);
export const blockWatchPartyParticipant = (roomId, userId) => api.post(`/watch-party/rooms/${roomId}/block`, { userId });
export const addWatchPartyQueueItem = (roomId, data) => api.post(`/watch-party/rooms/${roomId}/queue`, data);

export default api;
