import { Bookmark, BookmarkCheck } from "lucide-react";
import { useWatchlistItem } from "@shared/hooks/useWatchlist";
import { useAuth } from "@shared/context/useAuth";
import { useToast } from "@shared/context/useToast";

const VARIANTS = {
  overlay: {
    base: "grid h-8 w-8 place-items-center rounded-full border backdrop-blur-md",
    on: "border-violet-300/40 bg-violet-500 text-white",
    off: "border-white/15 bg-black/60 text-white hover:bg-violet-500",
  },
  pill: {
    base: "inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold backdrop-blur-md",
    on: "border-violet-400/40 bg-violet-500/20 text-violet-100",
    off: "border-white/12 bg-black/20 hover:border-[var(--media-accent-border)] hover:bg-[var(--media-accent-soft)]",
  },
  bar: {
    base: "flex h-11 w-[52px] shrink-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl text-[9px] font-semibold",
    on: "bg-violet-500 text-white",
    off: "text-zinc-300 hover:bg-white/10",
  },
};

function SaveButton({ media, mediaType, variant, className }) {
  const { saved, ready, toggle } = useWatchlistItem(media, mediaType);
  const toast = useToast();
  const style = VARIANTS[variant];
  const Icon = saved ? BookmarkCheck : Bookmark;
  const label = saved ? "Remover de Quero ver" : "Adicionar a Quero ver";

  const handleClick = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      await toggle();
    } catch (error) {
      toast.error("Quero ver", error?.message || "Não foi possível atualizar a lista.");
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!ready}
      aria-pressed={saved}
      aria-label={label}
      title={label}
      className={`transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 disabled:opacity-50 ${style.base} ${saved ? style.on : style.off} ${className}`}
    >
      <Icon size={variant === "overlay" ? 15 : 18} />
      {variant !== "overlay" && "Quero ver"}
    </button>
  );
}

export default function WatchlistButton({ media, mediaType, variant = "overlay", className = "" }) {
  const { user } = useAuth();
  if (!user || !media?.id || !["movie", "tv"].includes(mediaType)) return null;
  return <SaveButton media={media} mediaType={mediaType} variant={variant} className={className} />;
}
