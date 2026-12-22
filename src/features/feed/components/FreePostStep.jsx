import { useRef } from "react";
import { ArrowRight, ChevronLeft, Loader2 } from "lucide-react";
import { MentionTextarea } from "@features/media/components/reviews/MentionTextarea";
import RichTextToolbar from "@features/media/components/reviews/RichTextToolbar";
import { useMentionableUsers } from "@features/feed/hooks/useMentionableUsers";

export default function FreePostStep({ form, actions, onClose, canUseRichFormatting }) {
  const textareaRef = useRef(null);
  const mentionableUsers = useMentionableUsers(form.freeText);
  const updateText = (value) => actions.setFreeText(value.slice(0, 500));

  return (
    <div className="content-scrollbar min-h-0 flex-1 overflow-y-auto">
      <div className="px-5 pb-5 pt-5 sm:px-6">
        <button type="button" onClick={() => actions.setPostStep(1)} className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1.5 text-[10px] font-medium text-zinc-300 transition-colors hover:bg-white/[0.09]">
          <ChevronLeft size={13} /> Voltar
        </button>

        <RichTextToolbar
          inputRef={textareaRef}
          onChange={updateText}
          allowFormatting={canUseRichFormatting}
          allowSpoiler
          allowEmoji
          allowTemplates={false}
        />

        <div className="mt-3 overflow-hidden rounded-xl border border-white/[0.08] bg-black/15 transition-colors focus-within:border-violet-400/35">
          <MentionTextarea
            inputRefExternal={textareaRef}
            value={form.freeText}
            onChange={updateText}
            followingList={mentionableUsers}
            placeholder="Conte o que quiser: tô indo assistir Duna, um link, uma novidade..."
            maxLength={500}
            className="block min-h-[170px] w-full resize-none bg-transparent p-4 text-sm leading-6 text-zinc-100 outline-none placeholder:text-zinc-600"
            onFocus={({ target }) => target.setSelectionRange(target.value.length, target.value.length)}
            autoFocus
          />
          <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-3">
            <span className="text-[11px] leading-4 text-zinc-400">Use <strong className="text-zinc-300">||texto||</strong> para esconder spoilers</span>
            <span className={`text-[11px] font-black ${form.freeText.length > 450 ? "text-amber-400" : "text-zinc-400"}`}>{form.freeText.length}/500</span>
          </div>
        </div>
      </div>

      <footer className="sticky bottom-0 flex items-center justify-between gap-4 border-t border-white/[0.07] bg-[#141519]/95 px-5 py-3.5 backdrop-blur-md sm:px-6">
        <button type="button" onClick={onClose} className="px-3 py-2 text-xs font-bold text-zinc-500 transition-colors hover:text-white">Cancelar</button>
        <button
          type="button"
          onClick={actions.handleFreePostSubmit}
          disabled={form.isSubmitting || !form.freeText.trim()}
          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-30"
        >
          {form.isSubmitting ? <Loader2 className="animate-spin" size={15} /> : <><span>Publicar</span><ArrowRight size={15} /></>}
        </button>
      </footer>
    </div>
  );
}
