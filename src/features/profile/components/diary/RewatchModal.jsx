import { useState } from "react";
import { Loader2 } from "lucide-react";
import Modal from "@shared/components/ui/Modal";
import RatingStars from "@features/media/components/reviews/RatingStars";

const today = () => new Date().toLocaleDateString("en-CA");

function RewatchForm({ onSubmit }) {
  const [watchedAt, setWatchedAt] = useState(today);
  const [rating, setRating] = useState(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    await onSubmit({ watchedAt, ...(rating && { rating }) });
    setSaving(false);
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <label className="block text-xs font-semibold text-zinc-400">
        Quando você reassistiu?
        <input
          type="date"
          required
          value={watchedAt}
          max={today()}
          onChange={(event) => setWatchedAt(event.target.value)}
          className="mt-2 block w-full rounded-xl border border-white/[0.08] bg-black/20 px-4 py-3 text-sm text-white outline-none [color-scheme:dark] focus:border-violet-400/40"
        />
      </label>
      <div>
        <span className="mb-2 block text-xs font-semibold text-zinc-400">Nota (opcional)</span>
        <div className="flex items-center gap-4">
          <RatingStars value={rating} size={30} onChange={setRating} />
          {rating && (
            <button type="button" onClick={() => setRating(null)} className="text-xs text-zinc-500 hover:text-white">
              Sem nota
            </button>
          )}
        </div>
      </div>
      <button
        type="submit"
        disabled={saving}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-violet-100 disabled:opacity-50"
      >
        {saving && <Loader2 size={16} className="animate-spin" />}
        Salvar no diário
      </button>
    </form>
  );
}

export default function RewatchModal({ item, title, onClose, onSubmit }) {
  return (
    <Modal isOpen={Boolean(item)} onClose={onClose} title="Reassisti" size="sm" appearance="cinematic">
      <p className="mb-4 truncate text-sm font-medium text-zinc-200">{title}</p>
      <RewatchForm onSubmit={onSubmit} />
    </Modal>
  );
}
