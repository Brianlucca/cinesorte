import { useEffect, useState } from 'react';

const readDraft = (key) => {
  try {
    return sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
};

export function useFreePostDraft(userId) {
  const key = `cinesorte:free-post-draft:${userId}`;
  const [draft, setDraft] = useState(() => readDraft(key));

  useEffect(() => {
    try {
      if (draft) sessionStorage.setItem(key, draft);
      else sessionStorage.removeItem(key);
    } catch {
      // Storage may be unavailable; the draft still lives in memory.
    }
  }, [key, draft]);

  return [draft, setDraft];
}
