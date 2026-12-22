import { useCallback, useEffect, useRef, useState } from "react";
import { useDashboardLogic } from "@features/dashboard/hooks/useDashboardLogic";
import api, { getAccessibleLiveWatchPartyRooms, getChristmas, getFollowingFeed, getGlobalFeed } from "@shared/api/api";
import Hero, { HERO_SLIDE_DURATION } from "@features/dashboard/components/Hero";
import HomeExperience from "@features/dashboard/components/HomeExperience";
import MovieRow from "@features/dashboard/components/MovieRow";
import TrailerRow from "@features/dashboard/components/TrailerRow";
import ContinueWatching from "@features/dashboard/components/ContinueWatching";
import InTheaters from "@features/dashboard/components/InTheaters";
import { useAuth } from "@shared/context/useAuth";
import { isChristmasSeason } from "@shared/lib/christmas";
import {
  DASHBOARD_HERO_SET_CACHE_PREFIX,
  DASHBOARD_LISTS_CACHE_PREFIX,
  DASHBOARD_SOCIAL_CACHE_PREFIX,
} from "@shared/lib/localCacheKeys";

const HERO_SET_CACHE_PREFIX = DASHBOARD_HERO_SET_CACHE_PREFIX;
const HERO_SET_DURATION = 5 * 60 * 1000;
const HOME_SOCIAL_CACHE_PREFIX = DASHBOARD_SOCIAL_CACHE_PREFIX;
const HOME_LISTS_CACHE_PREFIX = DASHBOARD_LISTS_CACHE_PREFIX;
const HOME_EXTRAS_TTL = 10 * 60 * 1000;
const HOME_EXTRAS_MAX_CHARS = 200000;

const readCachedExtras = (cacheKey, ttl = HOME_EXTRAS_TTL) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(cacheKey));
    if (
      !parsed ||
      !Number.isFinite(parsed.timestamp) ||
      Date.now() - parsed.timestamp > ttl
    ) {
      localStorage.removeItem(cacheKey);
      return null;
    }

    return parsed.data;
  } catch {
    localStorage.removeItem(cacheKey);
    return null;
  }
};

const writeCachedExtras = (cacheKey, data) => {
  try {
    const serialized = JSON.stringify({ timestamp: Date.now(), data });
    if (serialized.length > HOME_EXTRAS_MAX_CHARS) return;
    localStorage.setItem(cacheKey, serialized);
  } catch {
    return;
  }
};

const readCachedHeroSet = (cacheKey) => {
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey));
    if (
      !cached ||
      !Array.isArray(cached.items) ||
      cached.items.length === 0 ||
      !Number.isFinite(cached.expiresAt) ||
      cached.expiresAt <= Date.now()
    ) {
      localStorage.removeItem(cacheKey);
      return null;
    }

    return cached;
  } catch {
    localStorage.removeItem(cacheKey);
    return null;
  }
};

const writeCachedHeroSet = (
  cacheKey,
  items,
  expiresAt,
  activeIndex = 0,
  slideStartedAt = Date.now(),
) => {
  try {
    localStorage.setItem(
      cacheKey,
      JSON.stringify({ items, expiresAt, activeIndex, slideStartedAt }),
    );
  } catch {
    // The hero can still work for the current visit when storage is unavailable.
  }
};

const resumeCachedHeroSet = (cacheKey) => {
  const cached = readCachedHeroSet(cacheKey);
  if (!cached) return null;

  const cachedIndex = Math.min(
    Math.max(Number(cached.activeIndex) || 0, 0),
    cached.items.length - 1,
  );
  const elapsed = Math.max(
    Date.now() - (Number(cached.slideStartedAt) || Date.now()),
    0,
  );
  const passedSlides = Math.floor(elapsed / HERO_SLIDE_DURATION);
  const resumedElapsed = elapsed % HERO_SLIDE_DURATION;

  return {
    items: cached.items,
    expiresAt: cached.expiresAt,
    index: (cachedIndex + passedSlides) % cached.items.length,
    elapsed: resumedElapsed,
    slideStartedAt: Date.now() - resumedElapsed,
  };
};

const RowWrapper = ({ children }) => (
  <div className="relative z-20 hover:z-30 transition-all duration-300">
    {children}
  </div>
);

const buildHeroItems = (data, currentHero, rotation = 0) => {
  const seen = new Set();
  const heroSeed = (Number(currentHero?.id) || 0) + rotation;
  const sources = [
    data.recommendedMovies || [],
    data.trendingDay || [],
    [...(data.recommendedSeries || []), ...(data.series || [])],
    data.inTheaters || [],
    data.trailers || [],
  ].map((source, sourceIndex) => {
    if (source.length < 2) return source;
    const offset = (heroSeed + sourceIndex) % source.length;
    return [...source.slice(offset), ...source.slice(0, offset)];
  });
  const selectedItems = [];
  const maxSourceLength = Math.max(0, ...sources.map((source) => source.length));

  if (currentHero?.id && currentHero.backdrop_path) {
    const mediaType = currentHero.media_type ||
      (currentHero.first_air_date ? "tv" : "movie");
    seen.add(`${mediaType}:${currentHero.id}`);
    selectedItems.push(currentHero);
  }

  const trailerItem = sources[4].find((candidate) => {
    if (!candidate?.id || !candidate.backdrop_path || !candidate.trailerKey) return false;
    const mediaType = candidate.media_type ||
      (candidate.first_air_date ? "tv" : "movie");
    return !seen.has(`${mediaType}:${candidate.id}`);
  });

  if (trailerItem) {
    const mediaType = trailerItem.media_type ||
      (trailerItem.first_air_date ? "tv" : "movie");
    seen.add(`${mediaType}:${trailerItem.id}`);
    selectedItems.push(trailerItem);
  }

  for (let itemIndex = 0; itemIndex < maxSourceLength; itemIndex += 1) {
    for (const source of sources) {
      const item = source[itemIndex];
      if (!item?.id || !item.backdrop_path) continue;
      const mediaType = item.media_type || (item.first_air_date ? "tv" : "movie");
      const key = `${mediaType}:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      selectedItems.push(item);
      if (selectedItems.length === 5) return selectedItems;
    }
  }

  return selectedItems;
};

export default function Dashboard() {
  const { user } = useAuth();
  const { data, currentHero, loading, heroReady, sectionsLoading, retry } = useDashboardLogic();
  const heroCacheScope = user?.username || user?.uid || "guest";
  const heroCacheKey = `${HERO_SET_CACHE_PREFIX}:${heroCacheScope}`;
  const initialHeroStateRef = useRef(undefined);

  if (initialHeroStateRef.current === undefined) {
    initialHeroStateRef.current = resumeCachedHeroSet(heroCacheKey);
  }

  const initialHeroState = initialHeroStateRef.current;
  const [heroItems, setHeroItems] = useState(initialHeroState?.items || []);
  const [heroExpiresAt, setHeroExpiresAt] = useState(
    initialHeroState?.expiresAt || null,
  );
  const [heroInitialPosition, setHeroInitialPosition] = useState({
    index: initialHeroState?.index || 0,
    elapsed: initialHeroState?.elapsed || 0,
  });
  const latestHeroDataRef = useRef(data);
  const latestCurrentHeroRef = useRef(currentHero);
  const heroInitializedRef = useRef(Boolean(initialHeroState));
  const heroRotationRef = useRef(0);
  const [socialPreview, setSocialPreview] = useState({ items: [] });
  const [userLists, setUserLists] = useState([]);
  const [liveHeroItems, setLiveHeroItems] = useState([]);
  const [christmas, setChristmas] = useState({ movies: [], series: [] });

  latestHeroDataRef.current = data;
  latestCurrentHeroRef.current = currentHero;

  useEffect(() => {
    if (!initialHeroState) return;

    writeCachedHeroSet(
      heroCacheKey,
      initialHeroState.items,
      initialHeroState.expiresAt,
      initialHeroState.index,
      initialHeroState.slideStartedAt,
    );
  }, [heroCacheKey, initialHeroState]);

  useEffect(() => {
    if (loading || !heroReady || !currentHero?.id || heroInitializedRef.current) return;

    heroInitializedRef.current = true;
    const cachedHeroSet = readCachedHeroSet(heroCacheKey);

    if (cachedHeroSet) {
      const resumedHeroSet = resumeCachedHeroSet(heroCacheKey);

      setHeroItems(resumedHeroSet.items);
      setHeroExpiresAt(resumedHeroSet.expiresAt);
      setHeroInitialPosition({
        index: resumedHeroSet.index,
        elapsed: resumedHeroSet.elapsed,
      });
      writeCachedHeroSet(
        heroCacheKey,
        resumedHeroSet.items,
        resumedHeroSet.expiresAt,
        resumedHeroSet.index,
        resumedHeroSet.slideStartedAt,
      );
      return;
    }

    const nextItems = buildHeroItems(latestHeroDataRef.current, currentHero);
    const nextExpiresAt = Date.now() + HERO_SET_DURATION;
    setHeroItems(nextItems);
    setHeroExpiresAt(nextExpiresAt);
    setHeroInitialPosition({ index: 0, elapsed: 0 });
    writeCachedHeroSet(heroCacheKey, nextItems, nextExpiresAt, 0, Date.now());
  }, [currentHero, heroCacheKey, heroReady, loading]);

  useEffect(() => {
    if (!heroExpiresAt) return undefined;

    const timeout = window.setTimeout(() => {
      if (!heroInitializedRef.current || !latestCurrentHeroRef.current?.id) {
        return;
      }

      heroRotationRef.current += 1;
      const nextItems = buildHeroItems(
        latestHeroDataRef.current,
        latestCurrentHeroRef.current,
        heroRotationRef.current,
      );
      const nextExpiresAt = Date.now() + HERO_SET_DURATION;

      setHeroItems(nextItems);
      setHeroExpiresAt(nextExpiresAt);
      setHeroInitialPosition({ index: 0, elapsed: 0 });
      writeCachedHeroSet(heroCacheKey, nextItems, nextExpiresAt, 0, Date.now());
    }, Math.max(heroExpiresAt - Date.now(), 0));

    return () => window.clearTimeout(timeout);
  }, [heroCacheKey, heroExpiresAt]);

  useEffect(() => {
    if (!isChristmasSeason()) return undefined;

    let active = true;
    Promise.allSettled([getChristmas("movie"), getChristmas("tv")]).then((results) => {
      if (!active) return;
      const [movies, series] = results.map((result) =>
        result.status === "fulfilled" && Array.isArray(result.value) ? result.value : [],
      );
      setChristmas({ movies, series });
    });

    return () => {
      active = false;
    };
  }, []);

  const handleHeroSlideChange = useCallback((activeIndex) => {
    writeCachedHeroSet(
      heroCacheKey,
      heroItems,
      heroExpiresAt,
      activeIndex,
      Date.now(),
    );
  }, [heroCacheKey, heroExpiresAt, heroItems]);

  useEffect(() => {
    if (!user) {
      setSocialPreview({ items: [], suggestions: [] });
      return undefined;
    }

    let cancelled = false;
    let followingItems = [];
    let globalItems = [];
    const socialCacheKey = `${HOME_SOCIAL_CACHE_PREFIX}:${user.username || user.uid || "guest"}`;

    const cachedSocial = readCachedExtras(socialCacheKey);
    if (Array.isArray(cachedSocial) && cachedSocial.length > 0) {
      setSocialPreview((previous) => ({ ...previous, items: cachedSocial }));
    }

    const publishSocialItems = () => {
      if (cancelled) return;
      const seenSocialItems = new Set();
      const items = [...followingItems, ...globalItems].filter((item) => {
        const key = item.uniqueKey || `${item.type}-${item.id}`;
        if (seenSocialItems.has(key)) return false;
        seenSocialItems.add(key);
        return true;
      });

      if (items.length > 0) writeCachedExtras(socialCacheKey, items);
      setSocialPreview((previous) => ({ ...previous, items }));
    };

    getFollowingFeed()
      .then((result) => {
        followingItems = Array.isArray(result?.items) ? result.items : [];
        publishSocialItems();
      })
      .catch(publishSocialItems);

    getGlobalFeed()
      .then((result) => {
        globalItems = Array.isArray(result?.items) ? result.items : [];
        publishSocialItems();
      })
      .catch(publishSocialItems);

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setSocialPreview({ items: [], suggestions: [] });
      setUserLists([]);
      setLiveHeroItems([]);
      return undefined;
    }

    let cancelled = false;
    const listsCacheKey = `${HOME_LISTS_CACHE_PREFIX}:${user.username || user.uid || "guest"}`;
    const cachedLists = readCachedExtras(listsCacheKey);
    if (Array.isArray(cachedLists) && cachedLists.length > 0) {
      setUserLists(cachedLists);
    }

    async function loadHomeExperience() {
      try {
        const [listsResult, liveResult] = await Promise.allSettled([
          api.get("/users/lists/me"),
          getAccessibleLiveWatchPartyRooms(),
        ]);

        if (cancelled) return;

        const lists = listsResult.status === "fulfilled" && Array.isArray(listsResult.value)
          ? listsResult.value
          : [];
        const liveRooms = liveResult.status === "fulfilled" && Array.isArray(liveResult.value)
          ? liveResult.value
          : [];

        if (listsResult.status === "fulfilled") {
          writeCachedExtras(listsCacheKey, lists);
        }
        setUserLists(lists);
        setLiveHeroItems(liveRooms.map((room) => ({
          id: "live-" + room.id,
          roomId: room.id,
          kind: "watch-party",
          title: room.name,
          overview: room.host?.bio || "Transmissão ao vivo no CineParty.",
          backdrop_path: room.media?.backdropPath ? `https://image.tmdb.org/t/p/original${room.media.backdropPath}` : room.host?.backgroundURL || room.preview?.image || null,
          host: room.host,
          participantCount: room.participantCount || 1,
          service: room.service,
        })));
      } catch {
        if (!cancelled) {
          setUserLists([]);
        }
      }
    }

    loadHomeExperience();

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setLiveHeroItems([]);
      return undefined;
    }

    if (loading) return undefined;
    let active = true;
    const refreshLives = async () => {
      try {
        const rooms = await getAccessibleLiveWatchPartyRooms();
        if (!active || !Array.isArray(rooms)) return;
        setLiveHeroItems(rooms.map((room) => ({
          id: "live-" + room.id,
          roomId: room.id,
          kind: "watch-party",
          title: room.name,
          overview: room.host?.bio || "Transmissão ao vivo no CineParty.",
          backdrop_path: room.media?.backdropPath ? `https://image.tmdb.org/t/p/original${room.media.backdropPath}` : room.host?.backgroundURL || room.preview?.image || null,
          host: room.host,
          participantCount: room.participantCount || 1,
          service: room.service,
        })));
      } catch {
        // Mantém o último estado conhecido durante oscilações temporárias.
      }
    };
    const timer = window.setInterval(refreshLives, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [loading, user]);

  if (heroItems.length === 0 && loading)
    return (
      <div className="-mt-16 min-h-screen bg-[#111216] px-4 pb-12 pt-20 md:mt-0 md:px-8 md:pt-24" role="status" aria-label="Carregando catálogo">
        <div className="h-[48vh] min-h-80 animate-pulse rounded-3xl bg-white/[0.04]" />
        {[0, 1, 2].map((row) => (
          <div key={row} className="mt-10">
            <div className="mb-4 h-6 w-48 animate-pulse rounded bg-white/[0.06]" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="aspect-[2/3] animate-pulse rounded-2xl bg-white/[0.04]" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );

  if (heroItems.length === 0)
    return (
      <div className="-mt-16 grid min-h-screen place-items-center bg-[#111216] px-6 pt-16 text-center md:mt-0 md:pt-0">
        <div>
          <p className="text-lg font-semibold text-white">Não foi possível carregar o catálogo agora.</p>
          <p className="mt-2 text-sm text-zinc-400">Verifique sua conexão e tente novamente.</p>
          <button
            type="button"
            onClick={retry}
            className="mt-5 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );

  const becauseSeed = data.becauseSeed;
  const rowData = { ...data, christmasMovies: christmas.movies, christmasSeries: christmas.series };
  const sections = [
    { id: "recommendedMovies", title: user ? "Escolhidos para você" : "Filmes para descobrir", variant: "poster" },
    {
      id: "becauseYouWatched",
      title: becauseSeed?.title
        ? `Porque você assistiu ${becauseSeed.title}`
        : "Recomendados para você",
      variant: "poster",
    },
    { id: "trendingDay", title: "Em alta hoje", variant: "poster" },
    { id: "christmasMovies", title: "Filmes de Natal", variant: "poster" },
    { id: "christmasSeries", title: "Séries no clima de Natal", variant: "poster" },
    {
      id: "animeTrending",
      title: "Central do anime",
      variant: "landscape",
    },
    {
      id: "animes",
      title: "Descubra animes",
      variant: "poster",
    },
    {
      id: "recommendedSeries",
      title: user ? "Séries para a sua próxima maratona" : "Séries para maratonar",
      variant: "poster",
      withBackdrop: true,
    },
    {
      id: "animations",
      title: "Animações em destaque",
      variant: "poster",
    },
    {
      id: "streaming",
      title: "Disponíveis nos streamings",
      variant: "poster",
      withBackdrop: true,
    },
    { id: "trailers", title: "Estreias em cena", type: "trailer" },
  ];
  const displayedHeroItems = user
    ? [...liveHeroItems, ...heroItems].slice(0, 6)
    : heroItems.slice(0, 6);

  return (
    <div className="-mt-16 w-full max-w-full overflow-x-hidden bg-[#111216] pb-24 md:mt-0 animate-in fade-in duration-500">

      <Hero
        key={`${heroExpiresAt || "hero-loading"}-${liveHeroItems.map(({ id }) => id).join("-")}`}
        items={displayedHeroItems}
        initialIndex={liveHeroItems.length ? 0 : heroInitialPosition.index}
        initialSlideElapsed={liveHeroItems.length ? 0 : heroInitialPosition.elapsed}
        onSlideChange={handleHeroSlideChange}
      />

      <div className="relative z-0 -mt-10 flex flex-col gap-8 bg-[#111216] pt-16 md:-mt-16 md:gap-10 md:pt-24">
        {user && <ContinueWatching />}
        {(data.trendingWeek || []).length > 0 && (
          <div className="space-y-1 md:space-y-2">
            <HomeExperience
              variant="top"
              data={data}
              socialItems={socialPreview.items}
              lists={userLists}
            />
          </div>
        )}
        <HomeExperience
          variant="reviews"
          data={data}
          socialItems={socialPreview.items}
          lists={userLists}
        />

        {sectionsLoading && !sections.some((section) => (data[section.id] || []).length > 0) && (
          <div className="px-5 sm:px-6 md:px-10 xl:px-14 2xl:px-16" role="status" aria-label="Carregando as fileiras">
            {[0, 1, 2].map((row) => (
              <div key={row} className={row > 0 ? "mt-8 md:mt-10" : ""}>
                <div className="mb-4 h-6 w-48 animate-pulse rounded bg-white/[0.06]" />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                  {Array.from({ length: 6 }, (_, index) => (
                    <div key={index} className="aspect-[2/3] animate-pulse rounded-2xl bg-white/[0.04]" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {sections.map((section) => {
          const items = rowData[section.id];
          if (!items || items.length === 0) return null;

          return (
            <div key={section.id} className="space-y-1 md:space-y-2">
              <RowWrapper>
                {section.type === 'trailer' ? (
                  <TrailerRow title={section.title} items={items} />
                ) : (
                  <MovieRow
                    title={section.title}
                    items={items}
                    variant={section.variant}
                    withBackdrop={section.withBackdrop}
                  />
                )}
              </RowWrapper>
            </div>
          );
        })}
        <InTheaters items={data.inTheaters} />
        {user && (
          <div>
            <HomeExperience
              variant="library"
              data={data}
              socialItems={socialPreview.items}
              lists={userLists}
            />
          </div>
        )}
      </div>
    </div>
  );
}
