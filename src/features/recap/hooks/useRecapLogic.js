import { useEffect, useMemo, useState } from "react";
import {
  getGenres,
  getConversationMessages,
  getMessageConversations,
  getMovieDetails,
  getUserInteractions,
  getUserReviewsOnly,
  getUserStats,
} from "@shared/api/api";
import { useAuth } from "@shared/context/useAuth";
import { latestRatedReviews } from "@features/media/utils/reviewList";

const DETAILS_LIMIT = 24;
const RECAP_CACHE_VERSION = 2;
const RECAP_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const recapRequests = new Map();

function createEmptyRecapState() {
  return {
    watchedItems: [],
    interactions: [],
    reviews: [],
    stats: {},
    genres: [],
    topInteractedUser: null,
  };
}

function getRecapCacheKey(username, year) {
  return `cinesorte:recap:v${RECAP_CACHE_VERSION}:${encodeURIComponent(username.toLowerCase())}:${year}`;
}

function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (value._seconds) return new Date(value._seconds * 1000);
  if (value.seconds) return new Date(value.seconds * 1000);

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function restoreRecapState(value) {
  if (!value || typeof value !== "object") return null;

  return {
    ...createEmptyRecapState(),
    ...value,
    watchedItems: Array.isArray(value.watchedItems)
      ? value.watchedItems.map((item) => ({ ...item, watchedDate: parseDate(item.watchedDate) }))
      : [],
    interactions: Array.isArray(value.interactions) ? value.interactions : [],
    reviews: Array.isArray(value.reviews) ? value.reviews : [],
    genres: Array.isArray(value.genres) ? value.genres : [],
    stats: value.stats && typeof value.stats === "object" ? value.stats : {},
  };
}

function readRecapCache(username, year, { allowStale = false } = {}) {
  if (!username || typeof window === "undefined") return null;

  const key = getRecapCacheKey(username, year);
  try {
    const cached = JSON.parse(window.localStorage.getItem(key));
    if (!cached?.data) return null;
    if (!allowStale && !(Number(cached.expiresAt) > Date.now())) return null;
    return restoreRecapState(cached.data);
  } catch {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Alguns modos privados bloqueiam ate a remocao do localStorage.
    }
    return null;
  }
}

function writeRecapCache(username, year, data) {
  if (!username || typeof window === "undefined") return;

  try {
    window.localStorage.setItem(getRecapCacheKey(username, year), JSON.stringify({
      cachedAt: Date.now(),
      expiresAt: Date.now() + RECAP_CACHE_TTL_MS,
      data,
    }));
  } catch {
    // O recap continua funcionando mesmo quando o navegador bloqueia ou enche o storage.
  }
}

function getMediaId(item) {
  return String(item?.mediaId || item?.id || "").replace(/^(movie-|tv-)/, "");
}

function getMediaType(item) {
  return item?.mediaType || item?.media_type || (item?.first_air_date ? "tv" : "movie");
}

function getPosterPath(item) {
  return item?.posterPath || item?.poster_path || item?.details?.poster_path || null;
}

function getBackdropPath(item) {
  return item?.backdropPath || item?.backdrop_path || item?.details?.backdrop_path || null;
}

async function fetchReviewsForYear(username, year) {
  if (!username) return [];

  const reviews = [];
  const seenCursors = new Set();
  let cursor = null;

  while (true) {
    const response = await getUserReviewsOnly(username, cursor);
    const items = Array.isArray(response?.items) ? response.items : [];
    reviews.push(...items);

    const oldestDate = parseDate(items.at(-1)?.createdAt);
    if (!response?.hasMore || !response?.nextCursor || (oldestDate && oldestDate.getFullYear() < year)) break;

    const nextCursor = String(response.nextCursor);
    if (seenCursors.has(nextCursor)) break;
    seenCursors.add(nextCursor);
    cursor = response.nextCursor;
  }

  return reviews.filter((review) => parseDate(review.createdAt)?.getFullYear() === year);
}

async function hydrateItems(items) {
  const unique = [];
  const seen = new Set();

  items.forEach((item) => {
    const id = getMediaId(item);
    const type = getMediaType(item);
    const key = `${type}:${id}`;
    if (!id || !["movie", "tv"].includes(type) || seen.has(key) || unique.length >= DETAILS_LIMIT) return;
    seen.add(key);
    unique.push({ key, id, type });
  });

  const detailsEntries = [];
  let cursor = 0;
  const workers = Array.from({ length: Math.min(5, unique.length) }, async () => {
    while (cursor < unique.length) {
      const candidate = unique[cursor];
      cursor += 1;
      try {
        detailsEntries.push([candidate.key, await getMovieDetails(candidate.type, candidate.id)]);
      } catch {
        detailsEntries.push([candidate.key, null]);
      }
    }
  });

  await Promise.all(workers);
  const detailsMap = new Map(detailsEntries);

  return items.map((item) => {
    const key = `${getMediaType(item)}:${getMediaId(item)}`;
    const details = detailsMap.get(key);
    if (!details) return item;

    return {
      ...item,
      mediaType: getMediaType(item),
      mediaId: getMediaId(item),
      mediaTitle: item.mediaTitle || item.title || item.name || details.title || details.name,
      posterPath: getPosterPath(item) || details.poster_path,
      backdropPath: getBackdropPath(item) || details.backdrop_path,
      genres: details.genres || [],
    };
  });
}

async function findMostInteractedUser(year) {
  const conversations = await getMessageConversations();
  const directConversations = (Array.isArray(conversations) ? conversations : [])
    .filter((conversation) => conversation.type === "direct")
    .slice(0, 10);

  if (directConversations.length === 0) return null;

  const messageResults = await Promise.allSettled(
    directConversations.map((conversation) => getConversationMessages(conversation.id, { limit: 60 })),
  );

  const scored = directConversations.map((conversation, index) => {
    const messages = messageResults[index].status === "fulfilled" && Array.isArray(messageResults[index].value)
      ? messageResults[index].value
      : [];
    const messagesThisYear = messages.filter((message) => parseDate(message.createdAt)?.getFullYear() === year);
    const partner = conversation.members?.find((member) => !member.isSelf) || {};

    return {
      name: partner.name || conversation.name || "Companhia de cinema",
      username: partner.username || null,
      photoURL: partner.photoURL || conversation.photoURL || null,
      interactionCount: messagesThisYear.length,
      totalRecentMessages: messages.length,
    };
  });

  const hasCurrentYearMessages = scored.some((entry) => entry.interactionCount > 0);
  return scored.sort((left, right) =>
    hasCurrentYearMessages
      ? right.interactionCount - left.interactionCount
      : right.totalRecentMessages - left.totalRecentMessages,
  )[0] || null;
}

function resolvePersonality({ totalWatched, movieCount, tvCount, topGenre, averageRating }) {
  if (totalWatched >= 50) {
    return { title: "Maratonista de Elite", description: "Você transformou o ano em uma sessão praticamente contínua." };
  }
  if (topGenre?.name?.toLowerCase().includes("document")) {
    return { title: "Explorador de Mundos", description: "Sua curiosidade sempre encontra uma história nova para investigar." };
  }
  if (averageRating >= 4.2) {
    return { title: "Coração de Cinema", description: "Você sabe reconhecer e celebrar histórias que realmente acertam em cheio." };
  }
  if (movieCount > tvCount * 2) {
    return { title: "Alma de Cinema", description: "Começo, meio, fim e créditos: seu ritual favorito cabe em uma sessão." };
  }
  if (tvCount > movieCount * 2) {
    return { title: "Caçador de Episódios", description: "Quando uma história merece tempo, você acompanha cada capítulo." };
  }
  return { title: "Curador de Histórias", description: "Seu ano misturou universos, formatos e emoções sem seguir uma fórmula." };
}

function normalizeWatchedItems(interactions, year) {
  return interactions
    .filter((item) => item.watched)
    .map((item) => {
      const watchedDate = parseDate(item.watchedAt || item.timestamp || item.lastInteraction);
      return {
        ...item,
        watchedDate,
        recapMonth: watchedDate?.getFullYear() === year ? watchedDate.getMonth() : null,
      };
    });
}

export function warmRecapCache(username, year = new Date().getFullYear()) {
  if (!username) return Promise.resolve(null);

  const cached = readRecapCache(username, year);
  if (cached) return Promise.resolve(cached);

  const requestKey = `${username.toLowerCase()}:${year}`;
  const pendingRequest = recapRequests.get(requestKey);
  if (pendingRequest) return pendingRequest;

  const interactionTask = getUserInteractions().then(async (response) => {
    const interactions = Array.isArray(response) ? response : [];
    const watchedItems = normalizeWatchedItems(interactions, year);
    return {
      interactions,
      watchedItems: await hydrateItems(watchedItems),
    };
  });

  const request = Promise.allSettled([
    interactionTask,
    getUserStats(),
    getGenres(),
    fetchReviewsForYear(username, year),
    findMostInteractedUser(year),
  ])
    .then((results) => {
      if (results[0].status === "rejected") {
        throw new Error("Nao foi possivel preparar o recap");
      }

      const interactionData = results[0].status === "fulfilled" ? results[0].value : {};
      const data = {
        ...createEmptyRecapState(),
        ...interactionData,
        stats: results[1].status === "fulfilled" ? results[1].value || {} : {},
        genres: results[2].status === "fulfilled" && Array.isArray(results[2].value) ? results[2].value : [],
        reviews: results[3].status === "fulfilled" ? results[3].value : [],
        topInteractedUser: results[4].status === "fulfilled" ? results[4].value : null,
      };

      writeRecapCache(username, year, data);
      return data;
    })
    .finally(() => recapRequests.delete(requestKey));

  recapRequests.set(requestKey, request);
  return request;
}

export function useRecapLogic(year = new Date().getFullYear()) {
  const { user } = useAuth();
  const [state, setState] = useState(() =>
    readRecapCache(user?.username, year, { allowStale: true }) || createEmptyRecapState(),
  );

  useEffect(() => {
    let active = true;
    const cached = readRecapCache(user?.username, year, { allowStale: true });
    setState(cached || createEmptyRecapState());

    warmRecapCache(user?.username, year)
      .then((data) => {
        if (active && data) setState(data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user?.username, year]);

  const recap = useMemo(() => {
    const annualWatchedItems = state.watchedItems.filter((item) => item.watchedDate?.getFullYear() === year);
    const artworkItems = annualWatchedItems.length > 0 ? annualWatchedItems : state.watchedItems;
    const monthCounts = Array.from({ length: 12 }, (_, month) =>
      annualWatchedItems.filter((item) => item.recapMonth === month).length,
    );
    const totalWatched = annualWatchedItems.length;
    const likesCount = state.interactions.filter((item) =>
      item.liked && parseDate(item.likedAt || item.lastInteraction || item.timestamp)?.getFullYear() === year,
    ).length;
    const movieCount = annualWatchedItems.filter((item) => getMediaType(item) === "movie").length;
    const tvCount = annualWatchedItems.filter((item) => getMediaType(item) === "tv").length;
    const hasMonthlyActivity = monthCounts.some((count) => count > 0);
    const topMonthIndex = hasMonthlyActivity
      ? monthCounts.indexOf(Math.max(...monthCounts))
      : new Date().getMonth();

    const genreCounts = new Map();
    annualWatchedItems.forEach((item) => {
      (item.genres || item.details?.genres || []).forEach((genre) => {
        genreCounts.set(String(genre.id), (genreCounts.get(String(genre.id)) || 0) + 1);
      });
    });

    if (genreCounts.size === 0) {
      Object.entries(user?.genreCounts || {}).forEach(([id, count]) => genreCounts.set(String(id), Number(count) || 0));
    }

    const topGenreEntry = [...genreCounts.entries()].sort((left, right) => right[1] - left[1])[0];
    const topGenre = topGenreEntry
      ? { id: topGenreEntry[0], count: topGenreEntry[1], name: state.genres.find((genre) => String(genre.id) === topGenreEntry[0])?.name || "Novas histórias" }
      : { id: null, count: 0, name: "Novas histórias" };

    const ratedReviews = latestRatedReviews(state.reviews).filter((review) => Number.isFinite(Number(review.rating)));
    const averageRating = ratedReviews.length
      ? ratedReviews.reduce((sum, review) => sum + Number(review.rating), 0) / ratedReviews.length
      : 0;
    const highestRated = [...ratedReviews].sort((left, right) => Number(right.rating) - Number(left.rating))[0] || null;

    const likedThisYear = (state.interactions || [])
      .filter((item) => item.liked && parseDate(item.likedAt || item.lastInteraction)?.getFullYear() === year)
      .sort((left, right) => (parseDate(right.likedAt)?.getTime() || 0) - (parseDate(left.likedAt)?.getTime() || 0));
    const favorite = highestRated || likedThisYear[0] || annualWatchedItems[0] || null;

    const artwork = artworkItems
      .filter((item) => getPosterPath(item) || getBackdropPath(item))
      .slice(0, 12);
    const topGenreArtwork = artworkItems
      .filter((item) => (item.genres || []).some((genre) => String(genre.id) === String(topGenre.id)))
      .slice(0, 6);

    return {
      year,
      totalWatched,
      likesCount,
      movieCount,
      tvCount,
      monthCounts,
      topMonthIndex,
      topMonthName: new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(new Date(year, topMonthIndex, 1)),
      topGenre,
      reviewsCount: state.reviews.length,
      averageRating,
      highestRated,
      favorite,
      artwork,
      topGenreArtwork,
      topInteractedUser: state.topInteractedUser,
      personality: resolvePersonality({ totalWatched, movieCount, tvCount, topGenre, averageRating }),
      profile: {
        name: user?.name || user?.displayName || user?.username || "Cinéfilo",
        username: user?.username || "cinesorte",
        photoURL: user?.photoURL || null,
        levelTitle: state.stats?.levelTitle || user?.levelTitle || "Espectador",
      },
    };
  }, [state, user, year]);

  return { ...state, recap };
}

