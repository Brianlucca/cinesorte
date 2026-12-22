import { useState } from "react";
import { Link } from "react-router-dom";
import { Film, Loader2, Plus, Search, X } from "lucide-react";
import Modal from "@shared/components/ui/Modal";
import { useSearchLogic } from "@shared/hooks/useSearchLogic";

const MAX_FAVORITES = 4;
const posterUrl = (path, size) => `https://image.tmdb.org/t/p/${size}${path}`;

function FavoritePoster({ film, onRemove, disabled }) {
  return (
    <div className="relative min-w-0">
      <Link
        to={`/app/movie/${film.id}`}
        title={film.title}
        className="block aspect-[2/3] overflow-hidden rounded-lg border border-white/[0.06] bg-white/[0.025] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
      >
        {film.poster_path ? (
          <img src={posterUrl(film.poster_path, "w342")} alt={film.title} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <span className="grid h-full place-items-center p-2 text-center text-[11px] text-zinc-500">{film.title}</span>
        )}
      </Link>
      {onRemove && (
        <button
          type="button"
          onClick={() => onRemove(film.id)}
          disabled={disabled}
          aria-label={`Remover ${film.title} dos favoritos`}
          className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full border border-white/15 bg-black/70 text-white transition-colors hover:bg-red-500 disabled:opacity-50"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}

function FilmPicker({ selectedIds, onSelect }) {
  const { query, setQuery, results, loading } = useSearchLogic();
  const films = results.filter(
    (item) => item.media_type === "movie" && item.poster_path && !selectedIds.has(item.id),
  );

  return (
    <div className="space-y-4">
      <label className="relative block">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-600" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar filme"
          aria-label="Buscar filme"
          autoFocus
          className="w-full rounded-xl border border-white/[0.08] bg-black/20 py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-400/40"
        />
      </label>
      {loading && <Loader2 size={20} className="mx-auto animate-spin text-violet-300" />}
      {!loading && query.trim().length > 1 && films.length === 0 && (
        <p className="text-center text-xs text-zinc-500">Nenhum filme encontrado.</p>
      )}
      <div className="grid max-h-[50vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
        {films.map((film) => (
          <button
            key={film.id}
            type="button"
            onClick={() => onSelect(film)}
            aria-label={`Escolher ${film.title}`}
            className="min-w-0 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <img src={posterUrl(film.poster_path, "w185")} alt="" className="aspect-[2/3] w-full rounded-lg object-cover transition-opacity hover:opacity-80" loading="lazy" />
            <span className="mt-1 block truncate text-[11px] text-zinc-400">{film.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function FavoriteFilms({ favorites = [], onSave }) {
  const [isPicking, setIsPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const editable = Boolean(onSave);
  const films = favorites.slice(0, MAX_FAVORITES);

  if (!editable && films.length === 0) return null;

  const save = async (next) => {
    setSaving(true);
    await onSave(next);
    setSaving(false);
  };

  const add = (film) => {
    setIsPicking(false);
    save([...films, { id: film.id, title: film.title, poster_path: film.poster_path }]);
  };

  const remove = (filmId) => {
    if (films.length === 1) setIsEditing(false);
    save(films.filter((film) => film.id !== filmId));
  };
  const emptySlots = editable ? MAX_FAVORITES - films.length : 0;

  return (
    <section className="rounded-xl border border-white/[0.06] bg-[#181a20] p-4 md:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-white sm:text-lg">Quatro filmes favoritos</h2>
        {editable && films.length > 0 && (
          <button
            type="button"
            onClick={() => setIsEditing((current) => !current)}
            aria-pressed={isEditing}
            className="rounded-full border border-white/[0.08] px-3 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-violet-400/40 hover:text-violet-200"
          >
            {isEditing ? "Concluir" : "Editar"}
          </button>
        )}
      </div>
      <div className="grid max-w-2xl grid-cols-4 gap-2 sm:gap-3">
        {films.map((film) => (
          <FavoritePoster key={film.id} film={film} onRemove={editable && isEditing ? remove : null} disabled={saving} />
        ))}
        {Array.from({ length: emptySlots }, (_, index) => (
          <button
            key={`empty-${index}`}
            type="button"
            onClick={() => setIsPicking(true)}
            disabled={saving}
            aria-label="Adicionar filme favorito"
            className="grid aspect-[2/3] place-items-center rounded-lg border border-dashed border-white/[0.1] bg-white/[0.012] text-zinc-600 transition-colors hover:border-violet-400/40 hover:text-violet-300 disabled:opacity-50"
          >
            {saving ? <Film size={18} /> : <Plus size={18} />}
          </button>
        ))}
      </div>
      <Modal isOpen={isPicking} onClose={() => setIsPicking(false)} title="Escolher filme" appearance="cinematic">
        <FilmPicker selectedIds={new Set(films.map((film) => film.id))} onSelect={add} />
      </Modal>
    </section>
  );
}
