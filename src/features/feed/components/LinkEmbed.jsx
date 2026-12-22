import { useState } from "react";
import { Play } from "lucide-react";
import { useLinkPreview } from "@features/feed/hooks/useLinkPreview";
import { findFirstLink } from "@features/feed/utils/links";
import { parseYouTubeLink } from "@features/feed/utils/youtube";

function YouTubePlayer({ id, start }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const startParam = start ? `&start=${start}` : "";

  return (
    <div className="relative mt-4 aspect-video w-full overflow-hidden rounded-lg bg-black ring-1 ring-white/[0.06]">
      {isPlaying ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1${startParam}`}
          title="Vídeo do YouTube"
          className="h-full w-full border-0"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setIsPlaying(true)} aria-label="Reproduzir vídeo" className="group/video block h-full w-full">
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" />
          <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/70 text-white transition-colors group-hover/video:bg-violet-500">
            <Play size={24} className="ml-1 fill-current" />
          </span>
        </button>
      )}
    </div>
  );
}

function PreviewImage({ src }) {
  const [hasFailed, setHasFailed] = useState(false);
  if (hasFailed || !src?.startsWith("https://")) return null;

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setHasFailed(true)}
      className="aspect-[1.91/1] w-full object-cover sm:aspect-square sm:w-32 sm:shrink-0"
    />
  );
}

function PreviewCard({ url }) {
  const { anchorRef, preview } = useLinkPreview(url);

  return (
    <div ref={anchorRef} className="min-h-px">
      {preview && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 flex flex-col overflow-hidden rounded-lg bg-[#111216] ring-1 ring-white/[0.06] transition-colors hover:ring-white/[0.14] sm:flex-row"
        >
          <PreviewImage src={preview.image} />
          <span className="block min-w-0 flex-1 break-words p-3.5">
            <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
              {preview.siteName || new URL(url).hostname}
            </span>
            {preview.title && <span className="mt-1 line-clamp-2 text-sm font-semibold leading-5 text-white">{preview.title}</span>}
            {preview.description && <span className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-400">{preview.description}</span>}
          </span>
        </a>
      )}
    </div>
  );
}

export default function LinkEmbed({ text, includeSpoilers }) {
  const url = findFirstLink(text, { includeSpoilers });
  if (!url) return null;

  const video = parseYouTubeLink(url);
  return video ? <YouTubePlayer key={url} {...video} /> : <PreviewCard key={url} url={url} />;
}
