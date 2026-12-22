import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { MentionInputField } from "@features/media/components/reviews/MentionInputField";
import { useMentionableUsers } from "@features/feed/hooks/useMentionableUsers";

export default function CommentForm({ onSubmit }) {
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const mentionableUsers = useMentionableUsers(text);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!text.trim() || isSending) return;

    setIsSending(true);
    const sent = await onSubmit(text.trim());
    if (sent) setText("");
    setIsSending(false);
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-3">
      <label className="flex min-w-0 flex-1">
        <span className="sr-only">Escreva um comentário</span>
        <MentionInputField
          value={text}
          onChange={(value) => setText(value.slice(0, 1000))}
          followingList={mentionableUsers}
          placeholder="Escreva um comentário..."
          className="w-full min-w-0 rounded-full border border-white/[0.09] bg-black/15 px-4 py-2.5 text-xs text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 focus:border-violet-400/40"
        />
      </label>
      <button
        type="submit"
        disabled={isSending || !text.trim()}
        aria-label="Enviar comentário"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-zinc-950 transition-colors hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-30"
      >
        {isSending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
      </button>
    </form>
  );
}
