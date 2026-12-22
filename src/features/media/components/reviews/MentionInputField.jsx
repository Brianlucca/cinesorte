import { useEffect, useState } from "react";
import { useMentionInput } from "@features/media/hooks/useMentionInput";
import { MentionDropdown } from "@features/media/components/reviews/MentionDropdown";

export function MentionInputField({
  value,
  onChange,
  followingList,
  placeholder,
  className,
  onSubmit,
  inputRefExternal,
}) {
  const { inputRef, showMentions, mentionIndex, filteredUsers, handleChange, handleKeyDown, insertMention } =
    useMentionInput({ value, onChange, followingList, onSubmit, inputRefExternal });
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
    <div className="relative flex-1">
      <input
        ref={inputRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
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