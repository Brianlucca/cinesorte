import { useEffect, useState } from "react";
import { getUserFollowing } from "@shared/api/api";
import { useAuth } from "@shared/context/useAuth";

export function useMentionableUsers(text) {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const username = user?.username;
  const isMentioning = text.includes("@");

  useEffect(() => {
    if (!username || !isMentioning) return undefined;

    let active = true;
    getUserFollowing(username)
      .then((value) => {
        if (active) setUsers(Array.isArray(value) ? value : []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [username, isMentioning]);

  return users;
}
