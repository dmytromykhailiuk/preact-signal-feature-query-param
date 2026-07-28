/**
 * `location.search` where a `location` exists — `undefined` during SSR, and
 * in the rare sandbox where reading it throws.
 */
const currentSearch = (): string | undefined => {
  try {
    return globalThis.location?.search;
  } catch {
    return undefined;
  }
};

/**
 * Reads one query param out of `source` — a search string (`"?a=1"` or
 * `"a=1"`), a full URL, or a hash (`"#/route?a=1"`). Falls back to
 * `location.search`, and to "no value" where there is no `location`.
 */
export const readQueryParam = (name: string, source?: string): string | null => {
  const raw = source ?? currentSearch();
  if (typeof raw !== "string" || raw === "") return null;

  // Everything before the first "?" is a path or an origin, and everything
  // after a "#" is a fragment — neither belongs to the query string.
  const start = raw.indexOf("?");
  const query = start === -1 ? raw : raw.slice(start + 1);
  const fragment = query.indexOf("#");

  return new URLSearchParams(fragment === -1 ? query : query.slice(0, fragment)).get(name);
};
