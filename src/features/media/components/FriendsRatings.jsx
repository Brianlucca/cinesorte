import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Star, User } from "lucide-react";
import { getFriendRatings } from "@shared/api/api";
import { useAuth } from "@shared/context/useAuth";

export default function FriendsRatings({ mediaId, mediaType }) {
  const { user } = useAuth();
  const [ratings, setRatings] = useState(null);

  useEffect(() => {
    setRatings(null);
    if (!user?.uid || !["movie", "tv"].includes(mediaType)) return undefined;

    let active = true;
    getFriendRatings(mediaId, mediaType)
      .then((data) => {
        if (active) setRatings(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.uid, mediaId, mediaType]);

  if (!ratings?.count) return null;

  return (
    <section className="border-t border-white/[0.07] pt-8">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-white md:text-2xl">Notas dos amigos</h2>
        <span className="text-xs text-zinc-500">
          Média {Number(ratings.average).toFixed(1)} · {ratings.count} {ratings.count === 1 ? "amigo" : "amigos"}
        </span>
      </div>
      <ul className="scrollbar-hide flex gap-3 overflow-x-auto pb-2">
        {ratings.items.map((item) => (
          <li key={item.reviewId} className="shrink-0">
            <Link
              to={`/app/profile/${item.username}`}
              className="flex w-24 flex-col items-center gap-2 rounded-xl bg-white/[0.025] p-3 transition-colors hover:bg-white/[0.05]"
            >
              <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-full bg-zinc-800 text-zinc-500">
                {item.userPhoto ? <img src={item.userPhoto} alt="" className="h-full w-full object-cover" loading="lazy" /> : <User size={18} />}
              </span>
              <span className="w-full truncate text-center text-[11px] font-medium text-zinc-300">@{item.username}</span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-yellow-300">
                <Star size={11} className="fill-current" /> {Number(item.rating).toFixed(1)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
