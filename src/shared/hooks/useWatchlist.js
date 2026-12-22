import { useCallback, useEffect, useSyncExternalStore } from "react";
import api, { addMediaToList, removeMediaFromList } from "@shared/api/api";
import { useAuth } from "@shared/context/useAuth";

export const WATCHLIST_ID = "watchlist";

const listeners = new Set();
let state = { owner: null, items: [], ready: false };
let fresh = false;
let pending = null;
let revision = 0;

const setState = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
};

const getKey = (mediaType, id) => `${mediaType}:${id}`;
const itemKey = (item) => getKey(item.media_type || "movie", item.id);

function load(owner) {
  if (state.owner !== owner) {
    fresh = false;
    pending = null;
    setState({ owner, items: [], ready: false });
  }
  if (fresh || pending) return;

  const startedAt = revision;
  const request = api.get("/users/lists/me")
    .then((lists) => {
      if (pending !== request) return;
      pending = null;
      if (startedAt !== revision) return load(owner);
      const watchlist = Array.isArray(lists) ? lists.find((list) => list.id === WATCHLIST_ID) : null;
      fresh = true;
      setState({ items: watchlist?.items || [], ready: true });
    })
    .catch(() => {
      if (pending === request) pending = null;
    });
  pending = request;
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) fresh = false;
  };
};

export function refreshWatchlist() {
  revision += 1;
  fresh = false;
  if (listeners.size && state.owner) load(state.owner);
}

const toMediaItem = (media, mediaType) => ({
  id: media.id,
  title: media.title || media.name,
  name: media.name || media.title,
  poster_path: media.poster_path || null,
  backdrop_path: media.backdrop_path || null,
  media_type: mediaType,
  vote_average: media.vote_average || 0,
  release_date: media.release_date || null,
  first_air_date: media.first_air_date || null,
});

const withItem = (items, item, saved) => {
  const others = items.filter((current) => itemKey(current) !== itemKey(item));
  return saved ? [...others, item] : others;
};

async function setSaved(item, saved) {
  revision += 1;
  setState({ items: withItem(state.items, item, saved) });
  try {
    if (saved) await addMediaToList(WATCHLIST_ID, item);
    else await removeMediaFromList(WATCHLIST_ID, item.id, item.media_type);
  } catch (error) {
    setState({ items: withItem(state.items, item, !saved) });
    throw error;
  }
}

function useWatchlistSnapshot(select) {
  const { user } = useAuth();
  const owner = user?.uid || user?.username || null;

  useEffect(() => {
    if (owner) load(owner);
  }, [owner]);

  return useSyncExternalStore(subscribe, () => select(state.owner === owner ? state : null));
}

export function useWatchlist() {
  return useWatchlistSnapshot((current) => current?.items) || [];
}

export function useWatchlistItem(media, mediaType) {
  const key = getKey(mediaType, media?.id);
  const saved = useWatchlistSnapshot((current) => Boolean(current?.items.some((item) => itemKey(item) === key)));
  const ready = useWatchlistSnapshot((current) => Boolean(current?.ready));
  const toggle = useCallback(
    () => setSaved(toMediaItem(media, mediaType), !saved),
    [media, mediaType, saved],
  );

  return { saved, ready, toggle };
}
