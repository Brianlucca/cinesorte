import { useState } from "react";
import { Loader2 } from "lucide-react";
import { MentionTextarea } from "@features/media/components/reviews/MentionTextarea";
import { useMentionableUsers } from "@features/feed/hooks/useMentionableUsers";

const MAX_LENGTH = 500;

export default function FeedTextEditor({ initialText, onSave, onCancel }) {
  const [draft, setDraft] = useState(initialText);
  const [isSaving, setIsSaving] = useState(false);
  const mentionableUsers = useMentionableUsers(draft);
  const text = draft.trim();
  const canSave = !isSaving && text.length > 0 && text.length <= MAX_LENGTH;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSave) return;

    setIsSaving(true);
    const saved = await onSave(text);
    if (!saved) setIsSaving(false);
  };

  return (
    <form onSubmit={handleSubmit} className="min-w-0 flex-1">
      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-black/15 transition-colors focus-within:border-violet-400/35">
        <MentionTextarea
          value={draft}
          onChange={setDraft}
          followingList={mentionableUsers}
          maxLength={MAX_LENGTH}
          className="block min-h-[120px] w-full resize-y bg-transparent p-3 text-sm leading-6 text-zinc-100 outline-none"
          onFocus={({ target }) => target.setSelectionRange(target.value.length, target.value.length)}
          autoFocus
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className={`text-[11px] font-semibold ${draft.length > 450 ? "text-amber-400" : "text-zinc-500"}`}>{draft.length}/{MAX_LENGTH}</span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onCancel} disabled={isSaving} className="px-3 py-2 text-xs font-bold text-zinc-500 transition-colors hover:text-white disabled:opacity-30">
            Cancelar
          </button>
          <button type="submit" disabled={!canSave} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-30">
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : "Salvar"}
          </button>
        </div>
      </div>
    </form>
  );
}
