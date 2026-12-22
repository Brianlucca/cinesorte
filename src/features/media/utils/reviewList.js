import { parseEpisodicId } from "@shared/lib/episodicMedia";

export const normalizeReview = (review) => ({
  ...review,
  isLikedByCurrentUser: !!review.isLikedByCurrentUser,
  likesCount: Number(review.likesCount) || 0,
  replies: review.replies || [],
  isEliteReview: review.isEliteReview === true,
});

export const normalizeReviews = (data) => (Array.isArray(data) ? data.map(normalizeReview) : []);

export const isMainReview = (review) => !parseEpisodicId(review.mediaId);

export const buildPendingReview = ({ user, mediaId, rating, text }) =>
  normalizeReview({
    id: `pending-${Date.now()}`,
    mediaId,
    rating: rating !== null ? Number(rating) : null,
    text,
    username: user.username,
    userPhoto: user.photoURL,
    levelTitle: user.levelTitle,
    createdAt: { _seconds: Math.floor(Date.now() / 1000) },
    isOwner: true,
    isPending: true,
  });

// O item fica "local" até a lista trazer a versão do servidor, casada pelo id do POST.
export const confirmReview = (reviews, pendingId, serverId) => {
  const pending = reviews.find((review) => review.id === pendingId);
  if (!pending) return reviews;
  const confirmed = { ...pending, id: serverId || pendingId, isPending: false, isLocal: true };
  const previous = reviews.find((review) => review.id === serverId);
  if (!previous) return reviews.map((review) => (review.id === pendingId ? confirmed : review));

  // O back preserva o campo que veio vazio.
  const rating = pending.rating ?? previous.rating;
  const text = pending.text?.trim() ? pending.text : previous.text;
  const updated = { ...previous, rating, text, isEdited: true, isPending: false, isLocal: true };
  return reviews
    .filter((review) => review.id !== pendingId)
    .map((review) => (review.id === serverId ? updated : review));
};

const authorMediaKey = ({ username, mediaId }) => {
  const media = parseEpisodicId(mediaId);
  return `${username}|${media ? `${media.tvId}-${media.season}-${media.episode}` : mediaId}`;
};

const createdTime = ({ createdAt }) =>
  createdAt?._seconds ? createdAt._seconds * 1000 : new Date(createdAt || 0).getTime();

// Há duplicatas antigas no banco: nas médias vale só a nota mais recente de cada pessoa por obra.
export const latestRatedReviews = (reviews) => {
  const latest = new Map();
  reviews
    .filter((review) => review.rating !== undefined && review.rating !== null)
    .forEach((review) => {
      const key = authorMediaKey(review);
      const current = latest.get(key);
      if (!current || createdTime(review) > createdTime(current)) latest.set(key, review);
    });
  return [...latest.values()];
};

const isSameSubmission = (first, second) =>
  first.mediaId === second.mediaId &&
  (first.text || "").trim() === (second.text || "").trim() &&
  Number(first.rating ?? -1) === Number(second.rating ?? -1);

export const mergeFetchedReviews = (current, fetched) => {
  const knownIds = new Set(current.map((review) => review.id));
  const unsynced = current.filter(
    (local) =>
      (local.isPending || local.isLocal) &&
      !fetched.some((review) => review.id === local.id) &&
      !fetched.some(
        (review) => review.isOwner && !knownIds.has(review.id) && isSameSubmission(review, local),
      ),
  );
  return [...unsynced, ...fetched];
};
