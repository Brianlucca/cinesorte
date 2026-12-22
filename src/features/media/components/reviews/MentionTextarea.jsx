import { useEffect, useState } from "react";
import { useMentionInput } from "@features/media/hooks/useMentionInput";
import { MentionDropdown } from "@features/media/components/reviews/MentionDropdown";

export function MentionTextarea({
  value,
  onChange,
  followingList,
  placeholder,
  className,
  onFocus,
  maxLength = 500,
  inputRefExternal,
  autoFocus,
}) {
  const { inputRef, showMentions, mentionIndex, filteredUsers, handleChange, handleKeyDown, insertMention } =
    useMentionInput({ value, onChange, followingList, inputRefExternal });
  const [anchorRect, setAnchorRect] = useState(null);

  useEffect(() => {
    if (!showMentions || !inputRef.current) {
      setAnchorRect(null);
      return undefined;
    }

    const updateRect = () => {
      if (!inputRef.current) return;
      setAnchorRect(inputRef.current.getBoundingClientRect());
    };

    updateRect();
    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);

    return () => {
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [showMentions, filteredUsers.length, inputRef]);

  return (
    <div className="relative w-full">
      <textarea
        ref={inputRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={onFocus}
        placeholder={placeholder}
        maxLength={maxLength}
        autoFocus={autoFocus}
        className={className}
      />
      {showMentions && filteredUsers.length > 0 && (
        <MentionDropdown
          filteredUsers={filteredUsers}
          mentionIndex={mentionIndex}
          onSelect={insertMention}
          anchorRect={anchorRect}
        />
      )}
    </div>
  );
}