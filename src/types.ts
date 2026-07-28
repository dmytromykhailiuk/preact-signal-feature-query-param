import type { ReadonlySignal } from "@preact/signals";

/**
 * `T` is the raw value — always a string, because that is what a query param
 * and `localStorage` can carry. `K` is what the feature exposes: `T` itself,
 * or whatever `valueMapper` turns it into.
 */
export interface FeatureQueryParamOptions<T extends string, K = T> {
  /**
   * The value used before `init()` runs and whenever nothing valid was found
   * in the URL or in storage. Must itself pass validation — an invalid default
   * throws at creation.
   */
  defaultValue: T;
  /** The full set of accepted raw values. Anything outside it is rejected. */
  availableValues?: ReadonlyArray<T>;
  /**
   * Extra check applied after `availableValues` — both must pass. Runs on
   * values coming from the URL, from storage and from `update()`.
   */
  validator?: (value: T) => boolean;
  /**
   * Maps the raw string to the value the app consumes — `"true"` to `true`,
   * `"4k"` to a resolution object. Runs inside a `computed`, so it must be
   * pure; it is re-evaluated only when the raw value actually changes.
   */
  valueMapper?: (value: T) => K;
  /**
   * Whether a resolved value is written to `localStorage` so it survives
   * reloads and navigation away from the URL that carried it.
   *
   * @default true
   */
  persist?: boolean;
  /**
   * The `localStorage` key to persist under. Defaults to the query param name.
   * Ignored when `persist` is `false`.
   */
  storageKey?: string;
}

export interface FeatureQueryParamInitOptions {
  /**
   * Ignore the persisted value and drop it — the feature falls back to
   * `defaultValue` unless the URL says otherwise. Use it for "start clean"
   * entry points, such as a fresh session or a logout redirect.
   *
   * @default false
   */
  withReset?: boolean;
  /**
   * Where to read the query param from. Accepts a search string
   * (`"?flag=true"` or `"flag=true"`), a full URL, or a hash
   * (`"#/route?flag=true"`). Defaults to `location.search` — and to nothing
   * at all where there is no `location`, such as during SSR.
   */
  search?: string;
}

export interface FeatureQueryParam<T extends string, K = T> {
  /** The query param this feature is read from. */
  readonly queryParamName: string;
  /** The `localStorage` key it persists under, or `null` when `persist` is `false`. */
  readonly storageKey: string | null;
  /** The default value, as passed at creation. */
  readonly defaultValue: T;
  /**
   * The mapped value. Bind it straight into JSX or read `.value` inside a
   * `computed` / `effect` — never unwrap it during render.
   */
  readonly signal$: ReadonlySignal<K>;
  /** The raw value behind `signal$`, before `valueMapper`. */
  readonly raw$: ReadonlySignal<T>;
  /** The current mapped value, read without subscribing. */
  readonly peek: () => K;
  /** Whether a value passes `availableValues` and `validator`. */
  readonly isValid: (value: unknown) => value is T;
  /** Whether `init()` has already run. */
  readonly isInitialized: () => boolean;
  /** Resolves once `init()` has run — immediately if it already has. */
  readonly afterInit: () => Promise<void>;
  /** Resolve the value from the URL, storage and default, in that order. */
  readonly init: (options?: FeatureQueryParamInitOptions) => void;
  /**
   * Set the value at runtime. Invalid values are rejected and change nothing;
   * the return value says whether the write went through.
   */
  readonly update: (value: T) => boolean;
  /** Back to `defaultValue`, dropping the persisted value. */
  readonly reset: () => void;
}
