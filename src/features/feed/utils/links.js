export const URL_SOURCE = "https?:\\/\\/[^\\s<>|]+";

const PROTECTED_PATTERN = new RegExp(`\\|\\|[^|]+\\|\\||${URL_SOURCE}`, "g");

const hasUnmatchedClosing = (url) => url.endsWith(")") && url.split("(").length < url.split(")").length;

export function splitTrailingPunctuation(match) {
  let url = match;
  while (/[.,;:!?\]}'"*]$/.test(url) || hasUnmatchedClosing(url)) url = url.slice(0, -1);
  return [url, match.slice(url.length)];
}

export function truncateText(text, maxLength) {
  if (!text || text.length <= maxLength) return text;

  let end = maxLength;
  for (const match of text.matchAll(PROTECTED_PATTERN)) {
    const matchEnd = match.index + match[0].length;
    if (match.index < maxLength && matchEnd > maxLength) end = matchEnd;
  }

  return end >= text.length ? text : `${text.slice(0, end)}...`;
}

export function findFirstLink(text, { includeSpoilers = false } = {}) {
  if (!text) return null;

  const visibleText = includeSpoilers ? text : text.replace(/\|\|[^|]+\|\|/g, " ");
  const match = visibleText.match(new RegExp(URL_SOURCE));
  return match ? splitTrailingPunctuation(match[0])[0] : null;
}
