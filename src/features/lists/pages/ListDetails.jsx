import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Copy,
  Film,
  Layers3,
  MoveRight,
  Search,
  User,
  X,
} from "lucide-react";
import {
  cloneList,
  getListDetails,
  getUserLists,
  moveMediaBetweenLists,
} from "@shared/api/api";
import { useToast } from "@shared/context/useToast";
import { refreshWatchlist, WATCHLIST_ID } from "@shared/hooks/useWatchlist";
import { useAuth } from "@shared/context/useAuth";
import MediaCard from "@shared/components/ui/MediaCard";
import MoveMediaModal from "@features/lists/components/MoveMediaModal";
import { getMediaKey } from "@shared/lib/mediaKey";

const getTitle = (item) => item.title || item.name || "Sem título";
const getType = (item) => item.media_type || (item.first_air_date ? "tv" : "movie");

export default function ListDetails() {
  const { username, listId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cloning, setCloning] = useState(false);
  const [ownedLists, setOwnedLists] = useState([]);
  const [moveItem, setMoveItem] = useState(null);
  const [moving, setMoving] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    async function load() {
      if (!username || !listId) return;
      try {
        const isOwnWatchlist = listId === WATCHLIST_ID && user?.username === username;
        const data = isOwnWatchlist
          ? (await getUserLists("me")).find((ownedList) => ownedList.id === WATCHLIST_ID)
          : await getListDetails(username, listId);
        if (!data) throw new Error("Lista não encontrada.");
        setList(data);
      } catch {
        toastRef.current.error("Erro", "Não foi possível carregar a lista.");
        navigate("/app/feed");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [username, listId, navigate, user?.username]);

  useEffect(() => {
    if (!user?.username || user.username !== username) {
      setOwnedLists([]);
      return undefined;
    }

    let active = true;
    getUserLists("me")
      .then((data) => {
        if (active) setOwnedLists(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setOwnedLists([]);
      });

    return () => {
      active = false;
    };
  }, [user?.username, username]);

  const handleClone = async () => {
    if (!user) return toast.error("Login necessário", "Entre para salvar a lista.");
    if (user.username === username) return toast.error("Ops", "Você já é o dono desta lista.");

    setCloning(true);
    try {
      await cloneList({
        originalListId: list.id,
        ownerUsername: list.owner?.username,
      });
      toast.success("Lista salva", "A coleção foi adicionada à sua biblioteca.");
      navigate("/app/lists");
    } catch (error) {
      toast.error("Erro", error.response?.data?.message || "Falha ao salvar a lista.");
    } finally {
      setCloning(false);
    }
  };

  const handleMove = async (targetListId) => {
    if (!moveItem || !list?.id || moving) return;

    setMoving(true);
    try {
      await moveMediaBetweenLists({
        sourceListId: list.id,
        targetListId,
        mediaId: moveItem.id,
        mediaType: moveItem.media_type || "movie",
      });
      refreshWatchlist();

      setList((current) => ({
        ...current,
        items: (current.items || []).filter((item) => getMediaKey(item) !== getMediaKey(moveItem)),
      }));
      setOwnedLists((current) => current.map((ownedList) => {
        if (ownedList.id === list.id) {
          return {
            ...ownedList,
            items: (ownedList.items || []).filter((item) => getMediaKey(item) !== getMediaKey(moveItem)),
          };
        }
        if (ownedList.id === targetListId) {
          const alreadyContains = (ownedList.items || []).some(
            (item) => getMediaKey(item) === getMediaKey(moveItem),
          );
          return alreadyContains
            ? ownedList
            : { ...ownedList, items: [...(ownedList.items || []), moveItem] };
        }
        return ownedList;
      }));

      const targetList = ownedLists.find((ownedList) => ownedList.id === targetListId);
      toast.success("Título movido", `${getTitle(moveItem)} agora está em ${targetList?.name || "outra lista"}.`);
      setMoveItem(null);
    } catch (error) {
      toast.error("Não foi possível mover", error.response?.data?.message || "Tente novamente em instantes.");
    } finally {
      setMoving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#111216] animate-in fade-in duration-500">
        <div className="h-11 w-11 animate-spin rounded-full border-2 border-white/10 border-t-violet-400" />
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-600">Abrindo coleção</p>
      </div>
    );
  }

  if (!list) return null;

  const items = list.items || [];
  const heroImage = items.find((item) => item.backdrop_path)?.backdrop_path;
  const posterPreview = items.filter((item) => item.poster_path).slice(0, 3);
  const ownerName = list.clonedFrom?.owner || list.owner?.username || username;
  const isOwner = user?.username === username;
  const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
  const visibleItems = items.filter((item) => {
    const matchesType = filter === "all" || getType(item) === filter;
    const matchesQuery = !normalizedQuery || getTitle(item).toLocaleLowerCase("pt-BR").includes(normalizedQuery);
    return matchesType && matchesQuery;
  });
  const moviesCount = items.filter((item) => getType(item) === "movie").length;
  const seriesCount = items.filter((item) => getType(item) === "tv").length;
  const formattedDate = list.updatedAt
    ? new Date(list.updatedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })
    : "";

  return (
    <main className="min-h-screen overflow-hidden bg-[#111216] pb-24 text-white animate-in fade-in duration-500">
      <section className="relative min-h-[420px] overflow-hidden border-b border-white/[0.06] md:min-h-[460px]">
        <div className="absolute inset-0 bg-[#181a20]">
          {heroImage && (
            <img
              src={`https://image.tmdb.org/t/p/original${heroImage}`}
              alt=""
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#111216_0%,rgba(17,18,22,0.90)_42%,rgba(17,18,22,0.28)_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111216] via-transparent to-black/25" />

        <div className="relative z-10 mx-auto flex min-h-[420px] max-w-[1440px] flex-col justify-between px-4 pb-6 pt-20 sm:px-6 md:min-h-[460px] md:px-10 md:pb-8 md:pt-24 xl:px-12">
          <Link
            to="/app/lists"
            className="inline-flex h-9 w-fit items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3.5 text-xs font-semibold text-zinc-200 backdrop-blur-xl transition-colors hover:bg-black/55 hover:text-white"
          >
            <ArrowLeft size={14} /> Minhas listas
          </Link>

          <div className="flex items-end justify-between gap-10 pb-5 md:pb-8">
            <div className="max-w-4xl">
              <div className="mb-4 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-lg border border-violet-400/20 bg-violet-500/10 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-violet-300 backdrop-blur-xl">
                  <Layers3 size={12} /> Coleção
                </span>
                {list.clonedFrom && (
                  <span className="inline-flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.018] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-zinc-400 backdrop-blur-xl">
                    <Copy size={11} /> Lista salva
                  </span>
                )}
              </div>

              <h1 className="max-w-4xl break-words text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">
                {list.name}
              </h1>
              {list.description && (
                <p className="mt-4 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-zinc-300/85 md:text-base md:leading-7">
                  {list.description}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-2.5 text-xs font-semibold text-zinc-400">
                <Link
                  to={`/app/profile/${ownerName}`}
                  className="inline-flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.018] py-1.5 pl-1.5 pr-3 backdrop-blur-xl transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <span className="grid h-7 w-7 place-items-center overflow-hidden rounded-full bg-white/[0.08] text-[10px] font-semibold text-white">
                    {!list.clonedFrom && list.owner?.photoURL ? (
                      <img src={list.owner.photoURL} alt="" className="h-full w-full object-cover" />
                    ) : (
                      ownerName?.[0]?.toUpperCase() || <User size={13} />
                    )}
                  </span>
                  @{ownerName}
                </Link>
                <span className="inline-flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.018] px-3.5 py-2.5 backdrop-blur-xl">
                  <Film size={13} /> {items.length} {items.length === 1 ? "título" : "títulos"}
                </span>
                {formattedDate && (
                  <span className="hidden items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.018] px-3.5 py-2.5 backdrop-blur-xl sm:inline-flex">
                    <Calendar size={13} /> {formattedDate}
                  </span>
                )}
              </div>

              {!isOwner && (
                <button
                  type="button"
                  onClick={handleClone}
                  disabled={cloning}
                  className="mt-6 inline-flex h-10 items-center gap-2.5 rounded-xl bg-white px-5 text-sm font-semibold text-black transition-colors hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Copy size={15} /> {cloning ? "Salvando..." : "Salvar na minha biblioteca"}
                </button>
              )}
            </div>

            {posterPreview.length > 0 && (
              <div className="relative mr-10 hidden h-64 w-60 shrink-0 lg:block xl:mr-20">
                {posterPreview.map((item, index) => (
                  <div
                    key={`${item.id}-${index}`}
                    className="absolute bottom-0 right-0 aspect-[2/3] w-32 overflow-hidden rounded-xl border border-white/[0.06] bg-[#181a20] shadow-[0_20px_45px_rgba(0,0,0,0.45)]"
                    style={{
                      transform: `translateX(${index * 42}px) translateY(${index * -4}px) rotate(${(index - 1) * 4}deg)`,
                      zIndex: 3 - index,
                    }}
                  >
                    <img src={`https://image.tmdb.org/t/p/w342${item.poster_path}`} alt="" className="h-full w-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-[1440px] px-4 pt-7 sm:px-6 md:px-10 md:pt-10 xl:px-12">
        <div className="flex flex-col justify-between gap-5 border-b border-white/[0.06] pb-6 lg:flex-row lg:items-end">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-300">Dentro da lista</span>
            <h2 className="mt-2 text-xl font-semibold tracking-[-0.02em] md:text-2xl">Todos os títulos</h2>
          </div>

          {items.length > 0 && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex rounded-xl border border-white/[0.06] bg-white/[0.018] p-1">
                {[
                  ["all", `Todos ${items.length}`],
                  ["movie", `Filmes ${moviesCount}`],
                  ["tv", `Séries ${seriesCount}`],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                      filter === value ? "bg-white text-black" : "text-zinc-500 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="relative block min-w-0 sm:w-64">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-600" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar nesta lista"
                  className="h-10 w-full rounded-xl border border-white/[0.06] bg-white/[0.018] pl-10 pr-10 text-xs text-white outline-none transition-colors placeholder:text-zinc-700 focus:border-violet-400/35"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    onClick={() => setQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </label>
            </div>
          )}
        </div>

        {visibleItems.length > 0 ? (
          <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 animate-in fade-in slide-in-from-bottom-3 duration-500">
            {visibleItems.map((item) => (
              <div key={`${getType(item)}-${item.id}`} className="group/item relative min-w-0">
                <MediaCard media={item} variant="home" />
                {isOwner && (
                  <button
                    type="button"
                    aria-label={`Mover ${getTitle(item)} para outra lista`}
                    title="Mover para outra lista"
                    onClick={() => setMoveItem(item)}
                    className="absolute left-2.5 top-2.5 z-20 grid h-8 w-8 place-items-center rounded-xl border border-white/15 bg-black/65 text-white opacity-100 shadow-lg backdrop-blur-xl transition-all hover:border-violet-300/35 hover:bg-violet-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 md:opacity-0 md:group-hover/item:opacity-100 md:group-focus-within/item:opacity-100"
                  >
                    <MoveRight size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-7 flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.06] bg-white/[0.012] px-6 text-center">
            <div className="mb-5 grid h-14 w-14 place-items-center rounded-xl border border-white/[0.06] bg-white/[0.018] text-zinc-600">
              {items.length === 0 ? <Film size={25} /> : <Search size={23} />}
            </div>
            <h3 className="text-lg font-semibold text-white">
              {items.length === 0 ? "Esta lista ainda está vazia" : "Nenhum título encontrado"}
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-6 text-zinc-600">
              {items.length === 0
                ? "Os filmes e séries adicionados aparecerão organizados aqui."
                : "Tente outro nome ou altere o filtro selecionado."}
            </p>
          </div>
        )}
      </section>

      {isOwner && (
        <MoveMediaModal
          item={moveItem}
          lists={ownedLists}
          currentListId={list.id}
          isMoving={moving}
          onClose={() => setMoveItem(null)}
          onMove={handleMove}
        />
      )}
    </main>
  );
}
