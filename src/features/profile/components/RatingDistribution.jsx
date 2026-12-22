import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { getRatingDistribution } from "@shared/api/api";

const formatNumber = (value) => String(value).replace(".", ",");
const starLabel = (rating) => `${formatNumber(rating)} ${rating < 2 ? "estrela" : "estrelas"}`;
const titleLabel = (count) => `${count} ${count === 1 ? "título" : "títulos"}`;

export default function RatingDistribution() {
  const [distribution, setDistribution] = useState(null);

  useEffect(() => {
    let active = true;
    getRatingDistribution()
      .then((data) => {
        if (active) setDistribution(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!distribution?.total) return null;

  const { total, average, buckets = [] } = distribution;
  const highest = Math.max(1, ...buckets.map((bucket) => bucket.count));

  return (
    <section className="rounded-xl border border-white/[0.06] bg-[#181a20] p-4 md:p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-white sm:text-lg">Minhas notas</h2>
        <span className="text-xs text-zinc-500">
          {titleLabel(total)} · média {formatNumber(Number(average || 0).toFixed(1))}
        </span>
      </div>
      <div className="flex h-24 items-end gap-1 sm:gap-2" role="list">
        {buckets.map((bucket) => (
          <div
            key={bucket.rating}
            role="listitem"
            title={`${starLabel(bucket.rating)}: ${titleLabel(bucket.count)}`}
            aria-label={`${starLabel(bucket.rating)}: ${titleLabel(bucket.count)}`}
            className="flex h-full min-w-0 flex-1 flex-col justify-end"
          >
            <span aria-hidden="true" className="mb-1 text-center text-[10px] font-medium leading-none text-zinc-400">
              {bucket.count > 0 ? bucket.count : ""}
            </span>
            <span
              className="block w-full rounded-t bg-violet-400/70"
              style={{ height: bucket.count ? `${Math.max(6, (bucket.count / highest) * 80)}%` : "2px" }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-zinc-500">
        <span className="inline-flex items-center gap-1"><Star size={9} className="fill-yellow-300 text-yellow-300" /> 0,5</span>
        <span className="inline-flex items-center gap-1"><Star size={9} className="fill-yellow-300 text-yellow-300" /> 5</span>
      </div>
    </section>
  );
}
