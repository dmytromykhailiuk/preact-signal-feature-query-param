import { waitFor } from "@dmytromykhailiuk/preact-signal-utils";
import { createLocalStorage } from "@dmytromykhailiuk/typed-local-storage";
import { type ReadonlySignal, batch, computed, signal } from "@preact/signals";
import type {
  FeatureQueryParam,
  FeatureQueryParamInitOptions,
  FeatureQueryParamOptions,
} from "./types";
import { readQueryParam } from "./utils/read-query-param";

/** The slice of a typed storage this module needs — see `persist: false`. */
interface ValueStore<T extends string> {
  get: () => T | undefined;
  set: (value: T) => void;
  clear: () => void;
}

const noopStore = <T extends string>(): ValueStore<T> => ({
  get: () => undefined,
  set: () => {},
  clear: () => {},
});

/**
 * A feature flag whose value comes from a query param, falls back to
 * `localStorage`, and ends at `defaultValue` — exposed as a typed signal.
 *
 * `K` defaults to `T`; passing anything else makes `valueMapper` required,
 * since it is the only thing that can produce a `K`.
 */
export const createFeatureQueryParam = <T extends string, K = T>(
  queryParamName: string,
  options: FeatureQueryParamOptions<T, K> &
    ([K] extends [T] ? unknown : { valueMapper: (value: T) => K }),
): FeatureQueryParam<T, K> => {
  const { defaultValue, availableValues, validator, valueMapper, persist = true } = options;
  const storageKey = persist ? (options.storageKey ?? queryParamName) : null;

  const isValid = (value: unknown): value is T =>
    typeof value === "string" &&
    (!availableValues || availableValues.includes(value as T)) &&
    (!validator || validator(value as T));

  // A default that cannot survive its own validation would leave the feature
  // with no reachable fallback — a config bug worth failing loudly on.
  if (!isValid(defaultValue)) {
    throw new Error(
      `Feature query param "${queryParamName}": defaultValue ${JSON.stringify(
        defaultValue,
      )} is not a valid value`,
    );
  }

  const store: ValueStore<T> =
    storageKey === null ? noopStore<T>() : createLocalStorage<T>(storageKey, { isString: true });

  const initialized$ = signal(false);
  const value$ = signal<T>(defaultValue);

  const raw$ = computed(() => value$.value);
  const signal$ = (
    valueMapper ? computed(() => valueMapper(raw$.value)) : raw$
  ) as ReadonlySignal<K>;

  /**
   * The persisted value, if there still is a usable one. Storage is shared,
   * hand-editable state that outlives deployments, so a value that no longer
   * validates — a removed variant, a stricter validator — is dropped rather
   * than carried into this session.
   */
  const storedValue = (): T | undefined => {
    const stored = store.get();
    if (stored === undefined) return undefined;
    if (isValid(stored)) return stored;
    store.clear();
    return undefined;
  };

  const init = ({ withReset = false, search }: FeatureQueryParamInitOptions = {}) => {
    const fromUrl = readQueryParam(queryParamName, search);
    const stored = storedValue();

    batch(() => {
      if (isValid(fromUrl)) {
        // The URL is an explicit, shareable choice — it wins and it sticks.
        if (fromUrl !== stored) store.set(fromUrl);
        value$.value = fromUrl;
      } else if (withReset) {
        if (stored !== undefined) store.clear();
        value$.value = defaultValue;
      } else {
        value$.value = stored ?? defaultValue;
      }

      initialized$.value = true;
    });
  };

  const update = (value: T): boolean => {
    if (!isValid(value)) return false;

    store.set(value);
    value$.value = value;
    return true;
  };

  const reset = () => {
    store.clear();
    value$.value = defaultValue;
  };

  return Object.freeze({
    queryParamName,
    storageKey,
    defaultValue,
    signal$,
    raw$: raw$ as ReadonlySignal<T>,
    peek: () => signal$.peek(),
    isValid,
    isInitialized: () => initialized$.peek(),
    afterInit: () => waitFor(() => initialized$.value),
    init,
    update,
    reset,
  });
};
