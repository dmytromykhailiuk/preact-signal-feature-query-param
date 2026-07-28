let counter = 0;

/**
 * Storage keys are registered globally for the lifetime of the module, so
 * every test needs a query param name of its own.
 */
export const uniqueName = (label = "flag") => `test-${label}-${++counter}`;

/** Points jsdom's `location.search` at a query string, without a reload. */
export const setSearch = (search: string) => {
  const query = search.replace(/^\?/, "");
  window.history.replaceState(null, "", query ? `/?${query}` : "/");
};
